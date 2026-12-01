import { MAX_PAGES, errorResult, looksLoggedOut, uniqueById, type StoreGame, type StoreLibraryResult } from './types';

// Histórico de pedidos da conta Epic (inclui jogos grátis resgatados). Não é uma API oficial.
const URL_BASE = 'https://www.epicgames.com/account/v2/payment/ajaxGetOrderHistory?locale=en-US';

type EpicItem = { description?: string; offerId?: string; namespace?: string; status?: string };
type EpicPage = { orders?: { orderStatus?: string; items?: EpicItem[] }[]; nextPageToken?: string | null };

const REFUNDED = /REFUND|REVOKE|CANCEL|CHARGEBACK/i;
// Moeda de jogo aparece no histórico como item; não é um jogo.
const NOT_A_GAME = /\bV-?Bucks\b|\bcurrency\b/i;

export async function readEpic(fetchFn: typeof fetch): Promise<StoreLibraryResult> {
  const games: StoreGame[] = [];
  const seenTokens = new Set<string>();
  let token: string | null = null;
  let finished = false;
  try {
    for (let i = 0; i < MAX_PAGES; i++) {
      const url = token ? `${URL_BASE}&nextPageToken=${encodeURIComponent(token)}` : URL_BASE;
      const res = await fetchFn(url, { credentials: 'include' });
      if (looksLoggedOut(res)) return { status: 'LOGGED_OUT' };
      if (!res.ok) return { status: 'ERROR', error: `HTTP ${res.status}` };
      const data = (await res.json()) as EpicPage;
      if (!Array.isArray(data.orders)) return { status: 'LOGGED_OUT' };

      for (const order of data.orders) {
        if (REFUNDED.test(order.orderStatus ?? '')) continue;
        for (const item of order.items ?? []) {
          if (!item.description || !item.offerId || REFUNDED.test(item.status ?? '')) continue;
          if (NOT_A_GAME.test(item.description)) continue;
          games.push({ id: `${item.namespace ?? ''}:${item.offerId}`, title: item.description, coverUrl: null });
        }
      }

      token = data.nextPageToken ?? null;
      if (!token || seenTokens.has(token)) {
        finished = true;
        break;
      }
      seenTokens.add(token);
    }
    // Lista parcial apagaria jogos no site: melhor falhar.
    if (!finished) return { status: 'ERROR', error: `mais de ${MAX_PAGES} páginas` };
    return { status: 'OK', games: uniqueById(games) };
  } catch (err) {
    return errorResult(err);
  }
}
