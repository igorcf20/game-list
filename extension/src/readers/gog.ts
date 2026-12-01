import { MAX_PAGES, errorResult, looksLoggedOut, uniqueById, type StoreGame, type StoreLibraryResult } from './types';

// Endpoint usado pela própria página "Minha coleção" da GOG. Não é uma API oficial.
const URL_BASE = 'https://embed.gog.com/account/getFilteredProducts?mediaType=1&page=';

type GogPage = { totalPages?: number; products?: { id: number | string; title?: string; image?: string; url?: string }[] };

/** A GOG manda o caminho da página do jogo ("/game/hades" ou "/en/game/hades"). */
export function gogStoreUrl(path: unknown): string | undefined {
  if (typeof path !== 'string' || !path.startsWith('/')) return undefined;
  const u = new URL(path, 'https://www.gog.com');
  return u.hostname === 'www.gog.com' && /\/game\//.test(u.pathname) ? u.href : undefined;
}

export async function readGog(fetchFn: typeof fetch): Promise<StoreLibraryResult> {
  const games: StoreGame[] = [];
  try {
    let total = 1;
    for (let page = 1; page <= Math.min(total, MAX_PAGES); page++) {
      const res = await fetchFn(URL_BASE + page, { credentials: 'include' });
      if (looksLoggedOut(res)) return { status: 'LOGGED_OUT' };
      if (!res.ok) return { status: 'ERROR', error: `HTTP ${res.status}` };
      const data = (await res.json()) as GogPage;
      if (!Array.isArray(data.products)) return { status: 'LOGGED_OUT' };
      total = Number(data.totalPages) || 0;
      for (const p of data.products) {
        if (!p.title) continue;
        games.push({
          id: String(p.id),
          title: p.title,
          coverUrl: p.image ? `https:${p.image}_392.jpg` : null,
          storeUrl: gogStoreUrl(p.url),
        });
      }
    }
    // Lista parcial apagaria jogos no site: melhor falhar.
    if (total > MAX_PAGES) return { status: 'ERROR', error: `mais de ${MAX_PAGES} páginas` };
    return { status: 'OK', games: uniqueById(games) };
  } catch (err) {
    return errorResult(err);
  }
}
