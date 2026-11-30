import type { LibraryEntry, Store } from '@prisma/client';
import { normalizeTitle } from '@/lib/titles';

export type UnifiedGame = { key: string; title: string; coverUrl: string | null; stores: Store[] };

/** Junta entradas de lojas diferentes que são o mesmo jogo. */
export function unifyEntries(entries: LibraryEntry[]): UnifiedGame[] {
  const byKey = new Map<string, UnifiedGame>();
  for (const e of entries) {
    const game = byKey.get(e.normalizedTitle);
    if (!game) {
      byKey.set(e.normalizedTitle, { key: e.normalizedTitle, title: e.title, coverUrl: e.coverUrl, stores: [e.store] });
      continue;
    }
    if (!game.stores.includes(e.store)) game.stores.push(e.store);
    game.coverUrl ??= e.coverUrl;
  }
  return [...byKey.values()].sort((a, b) => a.title.localeCompare(b.title));
}

export function filterGames(games: UnifiedGame[], opts: { query?: string; store?: Store }): UnifiedGame[] {
  const q = opts.query ? normalizeTitle(opts.query) : '';
  return games.filter((g) => (!q || g.key.includes(q)) && (!opts.store || g.stores.includes(opts.store)));
}
