import { NextResponse, type NextRequest } from 'next/server';
import { fetchSteamOwnedGames } from '@/lib/steam/library';
import { steamApiKey } from '@/lib/env';
import { runIgdbMatch } from '@/lib/igdb/run';
import { isCronAuthorized, runDailySteamSync } from '@/lib/sync/daily';

export const maxDuration = 300;

export async function GET(req: NextRequest) {
  if (!isCronAuthorized(req.headers.get('authorization'))) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const key = steamApiKey();
  const result = await runDailySteamSync((steamId) => fetchSteamOwnedGames(steamId, key, fetch), new Date());
  // O que sobrar do tempo da rodada vai para o casamento com a IGDB.
  const igdb = await runIgdbMatch({ limit: 2000, budgetMs: 40_000 });
  return NextResponse.json({ ...result, igdb });
}
