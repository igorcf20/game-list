import type { Game, LibraryEntry, PlayStatus, Store } from '@prisma/client';
import { normalizeTitle } from '@/lib/titles';
import { parseStoreLinks, storePageLink } from './links';
import { strongestStatus, type StatusFilter } from './play-status';

export type EntryWithGame = LibraryEntry & { game: Game | null };
export type UnifiedEntry = { id: string; store: Store; title: string; url: string; direct: boolean };
export type SteamReviews = { positive: number; total: number };
export type GameDetails = {
  criticRating: number | null;
  criticCount: number | null;
  userRating: number | null;
  userCount: number | null;
  year: number | null;
  genres: string[];
  steam: SteamReviews | null;
};
export type UnifiedGame = {
  key: string;
  title: string;
  coverUrl: string | null;
  stores: Store[];
  entries: UnifiedEntry[];
  /** O usuário juntou ou separou este card à mão. */
  manual: boolean;
  details: GameDetails;
  /** Quando o jogo entrou na biblioteca (a entrada mais recente), em ms. */
  addedAt: number;
  /** Minutos jogados somando as lojas que informam (Steam). Nulo se nenhuma informa. */
  playtimeMinutes: number | null;
  playtimeRecent: number | null;
  igdbId: number | null;
  similarIds: number[];
  /** Status que o usuário marcou (Quero jogar, Jogando...). */
  status: PlayStatus | null;
  /** Nota que o próprio jogador deu (1 a 10). */
  userScore: number | null;
};

type Group = { key: string; manual: boolean; items: EntryWithGame[]; titles: Set<string> };

/**
 * Junta entradas que são o mesmo jogo. Ordem de prioridade:
 * 1. escolha manual do usuário (groupKey);
 * 2. mesmo jogo da IGDB;
 * 3. mesmo nome normalizado (inclusive com um card que já casou pela IGDB).
 * Automaticamente, nunca junta duas entradas da mesma loja: são jogos distintos.
 */
export function unifyEntries(entries: EntryWithGame[], steamReviews: Map<string, SteamReviews> = new Map()): UnifiedGame[] {
  const groups = new Map<string, Group>();
  const byTitle = new Map<string, Group[]>();
  const hasStore = (g: Group, s: Store) => g.items.some((e) => e.store === s);

  const add = (key: string, e: EntryWithGame, manual = false) => {
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { key, manual, items: [], titles: new Set() }));
    g.items.push(e);
    if (!manual && !g.titles.has(e.normalizedTitle)) {
      g.titles.add(e.normalizedTitle);
      byTitle.set(e.normalizedTitle, [...(byTitle.get(e.normalizedTitle) ?? []), g]);
    }
  };
  const freeKey = (base: string, store: Store) => {
    let key = base;
    for (let n = 2; groups.get(key) && hasStore(groups.get(key)!, store); n++) key = `${base}#${n}`;
    return key;
  };

  for (const e of entries) if (e.groupKey) add(e.groupKey, e, true);
  for (const e of entries) if (!e.groupKey && e.igdbId !== null) add(freeKey(`igdb:${e.igdbId}`, e.store), e);
  for (const e of entries) {
    if (e.groupKey || e.igdbId !== null) continue;
    const join = byTitle.get(e.normalizedTitle)?.find((g) => !hasStore(g, e.store));
    add(join?.key ?? freeKey(`t:${e.normalizedTitle}`, e.store), e);
  }

  return [...groups.values()]
    .map((g): UnifiedGame => {
      const game = g.items.find((e) => e.game)?.game ?? null;
      const links = parseStoreLinks(game?.storeLinks);
      const steam = g.items.flatMap((e) => (e.store === 'STEAM' && steamReviews.get(e.storeGameId)) || [])[0] ?? null;
      return {
        key: g.key,
        title: game?.name ?? g.items[0].title,
        coverUrl: game?.coverUrl ?? g.items.find((e) => e.coverUrl)?.coverUrl ?? null,
        stores: [...new Set(g.items.map((e) => e.store))],
        entries: g.items.map((e) => ({ id: e.id, store: e.store, title: e.title, ...storePageLink(e, links) })),
        manual: g.manual,
        addedAt: Math.max(...g.items.map((e) => e.addedAt.getTime())),
        playtimeMinutes: sumKnown(g.items.map((e) => e.playtimeMinutes)),
        playtimeRecent: sumKnown(g.items.map((e) => e.playtimeRecent)),
        igdbId: game?.id ?? null,
        similarIds: game?.similarIds ?? [],
        status: strongestStatus(g.items.map((e) => e.playStatus)),
        userScore: maxKnown(g.items.map((e) => e.userScore)),
        details: {
          criticRating: game?.criticRating != null ? Math.round(game.criticRating) : null,
          criticCount: game?.criticRatingCount ?? null,
          userRating: game?.userRating != null ? Math.round(game.userRating) : null,
          userCount: game?.userRatingCount ?? null,
          year: game?.releaseDate ? game.releaseDate.getUTCFullYear() : null,
          genres: game?.genres ?? [],
          steam: steam && steam.total > 0 ? { positive: steam.positive, total: steam.total } : null,
        },
      };
    })
    .sort((a, b) => a.title.localeCompare(b.title));
}

function maxKnown(values: (number | null)[]): number | null {
  const known = values.filter((v): v is number => v !== null);
  return known.length ? Math.max(...known) : null;
}

function sumKnown(values: (number | null)[]): number | null {
  const known = values.filter((v): v is number => v !== null);
  return known.length ? known.reduce((a, b) => a + b, 0) : null;
}

export type FilterOpts = { query?: string; store?: Store; genre?: string; multiStore?: boolean; status?: StatusFilter };

export function filterGames(games: UnifiedGame[], opts: FilterOpts): UnifiedGame[] {
  const q = opts.query ? normalizeTitle(opts.query) : '';
  return games.filter(
    (g) =>
      (!q || normalizeTitle(g.title).includes(q) || g.entries.some((e) => normalizeTitle(e.title).includes(q))) &&
      (!opts.store || g.stores.includes(opts.store)) &&
      (!opts.genre || g.details.genres.includes(opts.genre)) &&
      (!opts.multiStore || g.stores.length > 1) &&
      (!opts.status || (opts.status === 'NONE' ? g.status === null : g.status === opts.status)),
  );
}

export const SORT_KEYS = ['nome', 'minha-nota', 'critica', 'steam', 'ano', 'recentes', 'horas'] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export function parseSort(raw: string | undefined): SortKey {
  return SORT_KEYS.includes(raw as SortKey) ? (raw as SortKey) : 'nome';
}

const steamPct = (g: UnifiedGame) => (g.details.steam ? g.details.steam.positive / g.details.steam.total : null);

/**
 * Ordena sem mudar a lista original. Notas e ano: maior primeiro, sem nota no fim.
 * Steam: % de positivas, com desempate pelo nº de avaliações (95% de 20 fica atrás de 95% de 20 mil).
 */
export function sortGames(games: UnifiedGame[], key: SortKey): UnifiedGame[] {
  const byTitle = (a: UnifiedGame, b: UnifiedGame) => a.title.localeCompare(b.title);
  const desc =
    (pick: (g: UnifiedGame) => number | null, tie: (g: UnifiedGame) => number = () => 0) =>
    (a: UnifiedGame, b: UnifiedGame) => {
      const x = pick(a);
      const y = pick(b);
      if (x === null && y === null) return byTitle(a, b);
      if (x === null) return 1;
      if (y === null) return -1;
      return y - x || tie(b) - tie(a) || byTitle(a, b);
    };
  const cmp: Record<SortKey, (a: UnifiedGame, b: UnifiedGame) => number> = {
    nome: byTitle,
    'minha-nota': desc((g) => g.userScore),
    horas: desc((g) => g.playtimeMinutes),
    critica: desc((g) => g.details.criticRating),
    steam: desc(steamPct, (g) => g.details.steam?.total ?? 0),
    ano: desc((g) => g.details.year),
    recentes: desc((g) => g.addedAt),
  };
  return [...games].sort(cmp[key]);
}

/** Gêneros presentes na biblioteca, os mais comuns primeiro. */
export function genreCounts(games: UnifiedGame[]): { genre: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const g of games) for (const genre of g.details.genres) counts.set(genre, (counts.get(genre) ?? 0) + 1);
  return [...counts].map(([genre, count]) => ({ genre, count })).sort((a, b) => b.count - a.count || a.genre.localeCompare(b.genre));
}

export function countByStore(games: UnifiedGame[]): Record<Store, number> {
  const counts: Record<Store, number> = { STEAM: 0, GOG: 0, EPIC: 0, AMAZON: 0 };
  for (const g of games) for (const s of g.stores) counts[s] += 1;
  return counts;
}

export function countByStatus(games: UnifiedGame[]): Record<StatusFilter, number> {
  const counts: Record<StatusFilter, number> = { WANT: 0, PLAYING: 0, FINISHED: 0, ABANDONED: 0, NONE: 0 };
  for (const g of games) counts[g.status ?? 'NONE'] += 1;
  return counts;
}
