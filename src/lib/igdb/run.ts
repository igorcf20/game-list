import { after } from 'next/server';
import { IgdbClient, igdbCredsFromEnv } from './client';
import { matchPendingGames } from './match';

let client: IgdbClient | null = null;

/** Casa jogos pendentes com a IGDB. Sem credenciais não faz nada; erro só vai para o log. */
export async function runIgdbMatch(opts: { limit?: number; budgetMs?: number } = {}) {
  const creds = igdbCredsFromEnv();
  if (!creds) return null;
  client ??= new IgdbClient(creds);
  try {
    return await matchPendingGames(client, {
      limit: opts.limit,
      deadline: opts.budgetMs === undefined ? undefined : Date.now() + opts.budgetMs,
    });
  } catch (err) {
    console.error('igdb match failed', err);
    return null;
  }
}

/** Agenda o casamento para depois da resposta (não atrasa a sincronização). */
export function scheduleIgdbMatch() {
  if (!igdbCredsFromEnv()) return;
  after(() => runIgdbMatch({ budgetMs: 30_000 }));
}
