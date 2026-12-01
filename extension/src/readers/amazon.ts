import { uniqueById, type StoreGame } from './types';

/**
 * EXPERIMENTAL: a Amazon não tem endpoint conhecido para a coleção do Prime Gaming.
 * A extensão abre a página da coleção numa aba em segundo plano e um content script
 * (amazon-scrape.ts) lê os cards com os seletores abaixo. Seletores não verificados
 * contra a página real; ajuste aqui quando testar com uma conta.
 */
export const AMAZON_COLLECTION_URL = 'https://gaming.amazon.com/my-collection';
export const AMAZON_SELECTORS = {
  loginForm: 'form[name="signIn"], #ap_email',
  tile: '[data-a-target="tw-core-card"], [data-a-target*="item-card"]',
  title: '[data-a-target="tw-core-card-title"], h3, [title]',
  link: 'a[href*="/details/"], a[href*="/dp/"]',
  image: 'img',
};

export type AmazonTile = { id: string; title: string; image: string | null };

export function parseAmazonTiles(tiles: AmazonTile[]): StoreGame[] {
  const games: StoreGame[] = [];
  for (const t of tiles) {
    const title = t.title?.trim();
    if (!t.id || !title) continue;
    games.push({ id: t.id, title, coverUrl: t.image?.startsWith('https://') ? t.image : null });
  }
  return uniqueById(games);
}
