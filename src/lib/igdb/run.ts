import { after } from 'next/server';
import { IgdbClient, igdbCredsFromEnv } from './client';
import { fetchMissingSimilar, matchPendingGames, refreshStaleGames } from './match';
import { refreshSteamReviews } from '@/lib/steam/reviews';

let client: IgdbClient | null = null;
const igdb = () => {
  const creds = igdbCredsFromEnv();
  if (!creds) return null;
  client ??= new IgdbClient(creds);
  return client;
};

async function safely<T>(label: string, job: () => Promise<T>): Promise<T | null> {
  try {
    return await job();
  } catch (err) {
    console.error(`${label} failed`, err);
    return null;
  }
}

/**
 * Completa os jogos com dados de fora: par na IGDB (nome, capa, notas, links) e avaliações da Steam.
 * Cada parte é independente; uma falha só vai para o log.
 */
export async function runEnrichment(opts: { limit?: number; budgetMs: number; refreshGames?: boolean }) {
  const start = Date.now();
  const deadline = (share: number) => start + opts.budgetMs * share;
  const c = igdb();
  const igdbMatch = c ? await safely('igdb match', () => matchPendingGames(c, { limit: opts.limit, deadline: deadline(0.5) })) : null;
  const igdbRefresh =
    c && opts.refreshGames && Date.now() < deadline(0.65) ? await safely('igdb refresh', () => refreshStaleGames(c, { limit: 500 })) : null;
  const similar = c && Date.now() < deadline(0.75) ? await safely('igdb similar', () => fetchMissingSimilar(c, { limit: 300 })) : null;
  const steamReviews = await safely('steam reviews', () =>
    refreshSteamReviews(fetch, { limit: opts.limit, deadline: deadline(1) }),
  );
  return { igdbMatch, igdbRefresh, similar, steamReviews };
}

/** Agenda o enriquecimento para depois da resposta (não atrasa a sincronização). */
export function scheduleEnrichment() {
  try {
    after(() => runEnrichment({ budgetMs: 30_000 }));
  } catch (err) {
    // Fora de um pedido (testes, scripts) não há "depois": o cron diário cobre.
    console.warn('enrichment not scheduled', err instanceof Error ? err.message : err);
  }
}
