// Executado DENTRO da aba da Amazon via chrome.scripting.executeScript.
// Precisa ser autocontido: não pode usar nada de fora da função.
import type { AmazonTile } from './readers/amazon';

export function scrapeAmazon(sel: {
  loginForm: string;
  tile: string;
  title: string;
  link: string;
  image: string;
}): AmazonTile[] | 'LOGGED_OUT' {
  if (document.querySelector(sel.loginForm)) return 'LOGGED_OUT';
  const tiles: AmazonTile[] = [];
  document.querySelectorAll(sel.tile).forEach((el) => {
    const titleEl = el.querySelector(sel.title);
    const title = (titleEl?.getAttribute('title') || titleEl?.textContent || '').trim();
    const href = el.querySelector<HTMLAnchorElement>(sel.link)?.href ?? '';
    const id = href ? new URL(href).pathname : title;
    const image = el.querySelector<HTMLImageElement>(sel.image)?.src ?? null;
    if (title) tiles.push({ id, title, image });
  });
  return tiles;
}
