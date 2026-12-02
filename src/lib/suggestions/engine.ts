import type { Game, Store } from '@prisma/client';
import type { UnifiedGame } from '@/lib/library/query';
import { parseStoreLinks } from '@/lib/library/links';

export type Reason =
  | { kind: 'genre'; genre: string }
  | { kind: 'similar'; to: string }
  | { kind: 'quality'; score: number }
  | { kind: 'library' }
  | { kind: 'want' };

export type OwnedSuggestion = { game: UnifiedGame; reason: Reason; score: number };
export type NewSuggestion = {
  id: number;
  title: string;
  coverUrl: string | null;
  criticRating: number | null;
  year: number | null;
  reason: Reason;
  links: { store: Store; url: string }[];
  searchUrl: string;
  score: number;
};
export type Favorite = { game: UnifiedGame; hours: number; recentHours: number };
export type Suggestions = {
  hasPlaytime: boolean;
  favorites: Favorite[];
  /** Jogos marcados como "Jogando". */
  playing: UnifiedGame[];
  topGenres: string[];
  backlog: OwnedSuggestion[];
  discover: NewSuggestion[];
};

const UNPLAYED_MAX_MINUTES = 60;
const LIMIT = 12;

/**
 * Quanto cada jogo pesa no gosto do usuário. Com tempo de jogo: horas (em log, para um jogo de 2 mil horas
 * não apagar o resto) mais um bônus para o que está jogando agora. Sem tempo de jogo em nenhuma loja,
 * cada jogo da biblioteca conta igual.
 */
// O que o usuário diz do jogo ajusta o peso: terminar conta a favor, abandonar quase anula.
const STATUS_FACTOR = { FINISHED: 1.3, PLAYING: 1, WANT: 1, ABANDONED: 0.2 } as const;

// A nota do próprio jogador também: 10 pesa 1,6x; 5 fica neutro; 1 pesa metade.
const scoreFactor = (s: number | null) => (s === null ? 1 : 0.4 + (s / 10) * 1.2);

function weightOf(g: UnifiedGame, hasPlaytime: boolean): number {
  const factor = (g.status ? STATUS_FACTOR[g.status] : 1) * scoreFactor(g.userScore);
  if (!hasPlaytime) return factor;
  if (g.playtimeMinutes === null) return 0.3 * factor; // loja que não informa: conta pouco
  return (Math.log2(1 + g.playtimeMinutes / 60) + Math.log2(1 + (g.playtimeRecent ?? 0) / 60)) * factor;
}

// Bônus para o que o usuário marcou como "Quero jogar".
const WANT_BONUS = 0.25;

function hasInfo(g: UnifiedGame) {
  return g.details.genres.length > 0 || g.details.criticRating !== null || g.details.userRating !== null || g.details.steam !== null;
}

function quality(d: { criticRating: number | null; userRating: number | null; steam: { positive: number; total: number } | null }) {
  if (d.criticRating !== null) return d.criticRating / 100;
  if (d.steam && d.steam.total >= 50) return d.steam.positive / d.steam.total;
  if (d.userRating !== null) return d.userRating / 100;
  return 0.5;
}

export function buildSuggestions(library: UnifiedGame[], catalog: Game[]): Suggestions {
  const hasPlaytime = library.some((g) => (g.playtimeMinutes ?? 0) > 0);
  const weights = new Map(library.map((g) => [g.key, weightOf(g, hasPlaytime)]));

  // Gosto por gênero: soma dos pesos dos jogos de cada gênero, normalizada para o maior = 1.
  const genreWeight = new Map<string, number>();
  for (const g of library) for (const genre of g.details.genres) genreWeight.set(genre, (genreWeight.get(genre) ?? 0) + weights.get(g.key)!);
  const maxGenre = Math.max(0, ...genreWeight.values());
  const affinity = (genres: string[]) => {
    if (!maxGenre || genres.length === 0) return { value: 0, best: null as string | null };
    let best: string | null = null;
    let value = 0;
    for (const genre of genres) {
      const a = (genreWeight.get(genre) ?? 0) / maxGenre;
      if (a > value) [value, best] = [a, genre];
    }
    return { value, best };
  };
  const topGenres = [...genreWeight].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g]) => g);

  const favorites: Favorite[] = hasPlaytime
    ? library
        .filter((g) => (g.playtimeMinutes ?? 0) >= 60)
        .sort((a, b) => weights.get(b.key)! - weights.get(a.key)!)
        .slice(0, 8)
        .map((g) => ({ game: g, hours: Math.round((g.playtimeMinutes ?? 0) / 60), recentHours: Math.round((g.playtimeRecent ?? 0) / 60) }))
    : [];

  const playing = library
    .filter((g) => g.status === 'PLAYING')
    .sort((a, b) => (b.playtimeRecent ?? 0) - (a.playtimeRecent ?? 0) || a.title.localeCompare(b.title));

  // Você já tem: com tempo de jogo, só o que foi jogado menos de 1 h; sem, a biblioteca toda.
  // O que o usuário já marcou como jogando, terminado ou abandonado sai; "Quero jogar" sempre entra.
  const ranked = library
    .filter((g) =>
      g.status === 'WANT' ? true : g.status === null && (hasPlaytime ? g.playtimeMinutes !== null && g.playtimeMinutes < UNPLAYED_MAX_MINUTES : true),
    )
    .map((g): OwnedSuggestion => {
      const a = affinity(g.details.genres);
      const q = quality(g.details);
      const want = g.status === 'WANT';
      const reason: Reason = want
        ? { kind: 'want' }
        : a.best && a.value >= 0.5
          ? { kind: 'genre', genre: a.best }
          : g.details.criticRating !== null && q >= 0.85
            ? { kind: 'quality', score: g.details.criticRating }
            : { kind: 'library' };
      return { game: g, reason, score: a.value * 0.6 + q * 0.4 + (want ? WANT_BONUS : 0) };
    })
    .sort((x, y) => y.score - x.score || x.game.title.localeCompare(y.game.title));
  // Jogo sem gênero nem nota não diz nada sobre o gosto: só entra se faltar sugestão com informação.
  const informative = ranked.filter((b) => hasInfo(b.game) || b.game.status === 'WANT');
  const backlog =
    informative.length >= 4
      ? informative.slice(0, LIMIT)
      : [...informative, ...ranked.filter((b) => !hasInfo(b.game) && b.game.status !== 'WANT')].slice(0, Math.max(informative.length, 6));

  // Para descobrir: parecidos (IGDB) com os jogos que mais pesam, que o usuário ainda não tem.
  const owned = new Set(library.flatMap((g) => (g.igdbId === null ? [] : [g.igdbId])));
  const ownedTitles = new Set(library.map((g) => g.title.toLowerCase()));
  const byId = new Map(catalog.map((c) => [c.id, c]));
  const sources = [...library]
    .filter((g) => g.similarIds.length > 0 && g.status !== 'ABANDONED')
    .sort((a, b) => weights.get(b.key)! - weights.get(a.key)!)
    .slice(0, 15);
  const votes = new Map<number, { score: number; from: string; fromWeight: number }>();
  for (const src of sources) {
    const w = weights.get(src.key)!;
    for (const id of src.similarIds) {
      const c = byId.get(id);
      if (!c || owned.has(id) || ownedTitles.has(c.name.toLowerCase())) continue;
      const v = votes.get(id) ?? { score: 0, from: src.title, fromWeight: 0 };
      v.score += w;
      if (w > v.fromWeight) [v.from, v.fromWeight] = [src.title, w];
      votes.set(id, v);
    }
  }
  const maxVote = Math.max(0, ...[...votes.values()].map((v) => v.score));
  const discover = [...votes]
    .map(([id, v]): NewSuggestion => {
      const c = byId.get(id)!;
      const links = parseStoreLinks(c.storeLinks) ?? {};
      return {
        id,
        title: c.name,
        coverUrl: c.coverUrl,
        criticRating: c.criticRating === null ? null : Math.round(c.criticRating),
        year: c.releaseDate ? c.releaseDate.getUTCFullYear() : null,
        reason: { kind: 'similar', to: v.from },
        links: (['STEAM', 'GOG', 'EPIC'] as const).flatMap((s) => (links[s] ? [{ store: s, url: links[s]! }] : [])),
        searchUrl: `https://store.steampowered.com/search/?term=${encodeURIComponent(c.name)}`,
        score:
          (v.score / maxVote) * 0.6 +
          affinity(c.genres).value * 0.2 +
          quality({ criticRating: c.criticRating, userRating: c.userRating, steam: null }) * 0.2,
      };
    })
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, LIMIT);

  return { hasPlaytime, favorites, playing, topGenres, backlog, discover };
}

/** Ids da IGDB que a página precisa buscar no cache para montar "Para descobrir". */
export function candidateIds(library: UnifiedGame[]): number[] {
  return [...new Set(library.flatMap((g) => g.similarIds))].slice(0, 2000);
}
