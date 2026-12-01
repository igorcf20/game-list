import { NextResponse, type NextRequest } from 'next/server';
import { fetchSteamOwnedGames } from '@/lib/steam/library';
import { steamApiKey } from '@/lib/env';
import { isCronAuthorized, runDailySteamSync } from '@/lib/sync/daily';

export const maxDuration = 300;

export async function GET(req: NextRequest) {
  if (!isCronAuthorized(req.headers.get('authorization'))) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const key = steamApiKey();
  const result = await runDailySteamSync((steamId) => fetchSteamOwnedGames(steamId, key, fetch), new Date());
  return NextResponse.json(result);
}
