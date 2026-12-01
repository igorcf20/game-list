import { NextResponse, type NextRequest } from 'next/server';
import { fetchSteamOwnedGames } from '@/lib/steam/library';
import { steamApiKey } from '@/lib/env';
import { runEnrichment } from '@/lib/igdb/run';
import { isCronAuthorized, runDailySteamSync } from '@/lib/sync/daily';

export const maxDuration = 300;

export async function GET(req: NextRequest) {
  if (!isCronAuthorized(req.headers.get('authorization'))) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const key = steamApiKey();
  const result = await runDailySteamSync((steamId) => fetchSteamOwnedGames(steamId, key, fetch), new Date(), { budgetMs: 200_000 });
  // O resto do tempo da rodada (maxDuration 300 s) completa notas, capas e links.
  const enrichment = await runEnrichment({ limit: 2000, budgetMs: 60_000, refreshGames: true });
  return NextResponse.json({ ...result, enrichment });
}
