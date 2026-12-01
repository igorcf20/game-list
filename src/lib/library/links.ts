import type { Store } from '@prisma/client';

export type StoreLink = { url: string; direct: boolean };
type EntryLike = { store: Store; storeGameId: string; storeUrl: string | null; title: string };

/**
 * Link para a página do jogo na loja. Ordem: o que a loja/extensão informou, o que a IGDB conhece,
 * e por fim a busca da loja pelo nome (direct = false).
 */
export function storePageLink(entry: EntryLike, igdbLinks: Partial<Record<Store, string>> | null): StoreLink {
  const q = encodeURIComponent(entry.title);
  const known = entry.storeUrl ?? igdbLinks?.[entry.store];
  switch (entry.store) {
    case 'STEAM':
      if (/^\d+$/.test(entry.storeGameId)) return { url: `https://store.steampowered.com/app/${entry.storeGameId}/`, direct: true };
      return known ? { url: known, direct: true } : { url: `https://store.steampowered.com/search/?term=${q}`, direct: false };
    case 'GOG':
      return known ? { url: known, direct: true } : { url: `https://www.gog.com/en/games?query=${q}`, direct: false };
    case 'EPIC':
      return known ? { url: known, direct: true } : { url: `https://store.epicgames.com/browse?q=${q}&sortBy=relevancy`, direct: false };
    case 'AMAZON':
      return known ? { url: known, direct: true } : { url: 'https://gaming.amazon.com/my-collection', direct: false };
  }
}

export function metacriticSearch(title: string): string {
  return `https://www.metacritic.com/search/${encodeURIComponent(title)}/?category=13`;
}

/** storeLinks vem do banco como JSON: aceita só lojas conhecidas e https. */
export function parseStoreLinks(raw: unknown): Partial<Record<Store, string>> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out: Partial<Record<Store, string>> = {};
  for (const s of ['STEAM', 'GOG', 'EPIC', 'AMAZON'] as const) {
    const v = (raw as Record<string, unknown>)[s];
    if (typeof v === 'string' && v.startsWith('https://')) out[s] = v;
  }
  return out;
}
