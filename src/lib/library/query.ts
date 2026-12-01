import type { LibraryEntry, Store } from '@prisma/client';
import { normalizeTitle } from '@/lib/titles';

export type UnifiedGame = { key: string; title: string; coverUrl: string | null; stores: Store[] };

/** Junta entradas de lojas diferentes que são o mesmo jogo. */
export function unifyEntries(entries: LibraryEntry[]): UnifiedGame[] {
  const byKey = new Map<string, UnifiedGame>();
  for (const e of entries) {
    // Junta só entre lojas diferentes: dois jogos da mesma loja com o mesmo nome são jogos distintos.
    let key = e.normalizedTitle;
    for (let n = 2; byKey.get(key)?.stores.includes(e.store); n++) key = `${e.normalizedTitle}#${n}`;
    const game = byKey.get(key);
    if (!game) {
      byKey.set(key, { key, title: e.title, coverUrl: e.coverUrl, stores: [e.store] });
      continue;
    }
    game.stores.push(e.store);
    game.coverUrl ??= e.coverUrl;
  }
  return [...byKey.values()].sort((a, b) => a.title.localeCompare(b.title));
}

export function filterGames(games: UnifiedGame[], opts: { query?: string; store?: Store }): UnifiedGame[] {
  const q = opts.query ? normalizeTitle(opts.query) : '';
  return games.filter((g) => (!q || normalizeTitle(g.title).includes(q)) && (!opts.store || g.stores.includes(opts.store)));
}

export function countByStore(games: UnifiedGame[]): Record<Store, number> {
  const counts: Record<Store, number> = { STEAM: 0, GOG: 0, EPIC: 0, AMAZON: 0 };
  for (const g of games) for (const s of g.stores) counts[s] += 1;
  return counts;
}
