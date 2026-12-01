import type { Game, LibraryEntry, Store } from '@prisma/client';
import { normalizeTitle } from '@/lib/titles';
import { parseStoreLinks, storePageLink } from './links';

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

export function filterGames(games: UnifiedGame[], opts: { query?: string; store?: Store }): UnifiedGame[] {
  const q = opts.query ? normalizeTitle(opts.query) : '';
  return games.filter(
    (g) =>
      (!q || normalizeTitle(g.title).includes(q) || g.entries.some((e) => normalizeTitle(e.title).includes(q))) &&
      (!opts.store || g.stores.includes(opts.store)),
  );
}

export function countByStore(games: UnifiedGame[]): Record<Store, number> {
  const counts: Record<Store, number> = { STEAM: 0, GOG: 0, EPIC: 0, AMAZON: 0 };
  for (const g of games) for (const s of g.stores) counts[s] += 1;
  return counts;
}
