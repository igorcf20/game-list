import { uniqueById, type StoreGame, type StoreLibraryResult } from './types';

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
    // O id é o caminho do link do card: vira o link da página do jogo.
    const storeUrl = t.id.startsWith('/') && !t.id.startsWith('//') ? `https://gaming.amazon.com${t.id}` : undefined;
    games.push({ id: t.id, title, coverUrl: t.image?.startsWith('https://') ? t.image : null, storeUrl });
  }
  return uniqueById(games);
}

/** Zero cards quase sempre quer dizer que a página mudou, e não que a coleção está vazia. */
export function amazonResult(scraped: AmazonTile[] | 'LOGGED_OUT' | undefined): StoreLibraryResult {
  if (scraped === 'LOGGED_OUT') return { status: 'LOGGED_OUT' };
  const games = parseAmazonTiles(scraped ?? []);
  if (games.length === 0) return { status: 'ERROR', error: 'nenhum jogo encontrado na página da Amazon' };
  return { status: 'OK', games };
}
