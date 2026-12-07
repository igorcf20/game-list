import { normalizeTitle } from '@/lib/titles';
import { unifyEntries, type EntryWithGame, type UnifiedGame } from '@/lib/library/query';

/** Peso de uma avaliação pelas horas jogadas: sem dado = 1; menos de 1 h = 0,5; de 1 h até 50 h sobe de 1 a 2. */
export function ratingWeight(minutes: number | null): number {
  if (minutes === null) return 1;
  if (minutes < 60) return 0.5;
  return 1 + Math.min(1, minutes / 60 / 50);
}

// Quantas avaliações "imaginárias" na média do site cada jogo começa tendo.
export const PRIOR_WEIGHT = 5;
/** Abaixo disso o jogo aparece numa lista à parte, sem posição no ranking. */
export const MIN_RATINGS = 3;
/**
 * A mediana de horas só aparece com pelo menos tantas pessoas que liberaram as horas no perfil.
 * Com 1 ou 2, a "mediana" revelaria as horas de alguém que escolheu escondê-las.
 */
export const MIN_HOURS_SHOWN = 3;
const FALLBACK_MEAN = 7;

export type Rating = { userId: string; score: number; minutes: number | null };
export type RankedGame = {
  key: string;
  igdbId: number | null;
  title: string;
  coverUrl: string | null;
  genres: string[];
  criticRating: number | null;
  year: number | null;
  /** Nota do ranking (0 a 10, uma casa). */
  score: number;
  /** Média simples das notas, para mostrar ao lado. */
  average: number;
  count: number;
  /** Tem avaliações suficientes para ter posição no ranking. */
  ranked: boolean;
  /** Mediana das horas de quem informou (Steam); null se ninguém informou. */
  medianHours: number | null;
  ratings: Rating[];
};

/** Chave do jogo no ranking: o jogo da IGDB quando conhecido; senão o nome normalizado. */
export function rankingKey(igdbId: number | null, title: string): string {
  return igdbId !== null ? `igdb:${igdbId}` : `t:${normalizeTitle(title)}`;
}

/** Jogo sem casamento na IGDB entra no mesmo jogo de quem casou, se o nome for igual. */
export function keyResolver(scored: EntryWithGame[]) {
  const igdbByTitle = new Map<string, number>();
  for (const e of scored)
    if (e.game) {
      igdbByTitle.set(e.normalizedTitle, e.game.id);
      igdbByTitle.set(normalizeTitle(e.game.name), e.game.id);
    }
  return (card: UnifiedGame) => rankingKey(card.igdbId ?? igdbByTitle.get(normalizeTitle(card.title)) ?? null, card.title);
}

/** Notas que uma pessoa deu, pela chave do ranking. */
export function scoresOf(scored: EntryWithGame[], userId: string): Map<string, number> {
  const keyOf = keyResolver(scored);
  const out = new Map<string, number>();
  for (const card of unifyEntries(scored.filter((e) => e.userId === userId)))
    if (card.userScore !== null) out.set(keyOf(card), Math.max(card.userScore, out.get(keyOf(card)) ?? 0));
  return out;
}

/**
 * Ranking a partir das entradas com nota. Agrupa por pessoa com a mesma regra dos cards da
 * biblioteca (uma nota por pessoa por jogo, mesmo que tenha o jogo em duas lojas).
 */
export function buildRanking(scored: EntryWithGame[], hoursVisible: (userId: string) => boolean = () => false): RankedGame[] {
  const byUser = new Map<string, EntryWithGame[]>();
  for (const e of scored) if (e.userScore !== null) byUser.set(e.userId, [...(byUser.get(e.userId) ?? []), e]);

  type Acc = Omit<RankedGame, 'score' | 'average' | 'count' | 'medianHours' | 'ranked'>;
  const keyOf = keyResolver(scored);
  const games = new Map<string, Acc>();
  for (const [userId, entries] of byUser) {
    for (const card of unifyEntries(entries)) {
      if (card.userScore === null) continue;
      const key = keyOf(card);
      let g = games.get(key);
      if (!g) {
        g = {
          key,
          igdbId: card.igdbId,
          title: card.title,
          coverUrl: card.coverUrl,
          genres: card.details.genres,
          criticRating: card.details.criticRating,
          year: card.details.year,
          ratings: [],
        };
        games.set(key, g);
      }
      if (!g.coverUrl && card.coverUrl) g.coverUrl = card.coverUrl;
      // Mesma pessoa duas vezes no mesmo jogo (cards separados à mão): vale a maior nota, uma vez só.
      const mine = g.ratings.find((r) => r.userId === userId);
      if (mine) {
        if (card.userScore > mine.score) mine.score = card.userScore;
        if (card.playtimeMinutes !== null) mine.minutes = (mine.minutes ?? 0) + card.playtimeMinutes;
      } else {
        g.ratings.push({ userId, score: card.userScore, minutes: card.playtimeMinutes });
      }
    }
  }

  let wSum = 0;
  let wTotal = 0;
  for (const g of games.values())
    for (const r of g.ratings) {
      const w = ratingWeight(r.minutes);
      wSum += w * r.score;
      wTotal += w;
    }
  const mean = wTotal > 0 ? wSum / wTotal : FALLBACK_MEAN;

  return [...games.values()]
    .map((g): RankedGame => {
      let s = 0;
      let w = 0;
      for (const r of g.ratings) {
        const rw = ratingWeight(r.minutes);
        s += rw * r.score;
        w += rw;
      }
      // Só entra na mediana quem escolheu "Público com horas"; o peso da nota usa as horas de todos
      // (é só uma faixa e não aparece na tela).
      const hours = g.ratings.flatMap((r) => (r.minutes === null || !hoursVisible(r.userId) ? [] : [r.minutes / 60])).sort((a, b) => a - b);
      return {
        ...g,
        score: round1((PRIOR_WEIGHT * mean + s) / (PRIOR_WEIGHT + w)),
        average: round1(g.ratings.reduce((a, r) => a + r.score, 0) / g.ratings.length),
        count: g.ratings.length,
        ranked: g.ratings.length >= MIN_RATINGS,
        medianHours: hours.length >= MIN_HOURS_SHOWN ? Math.round(median(hours)) : null,
      };
    })
    .sort((a, b) => Number(b.ranked) - Number(a.ranked) || b.score - a.score || b.count - a.count || a.title.localeCompare(b.title));
}

function median(sorted: number[]): number {
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
