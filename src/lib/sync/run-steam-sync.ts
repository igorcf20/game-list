import { fetchSteamOwnedGames } from '@/lib/steam/library';
import { steamApiKey } from '@/lib/env';
import { syncSteamLibrary } from '@/lib/sync/steam-sync';

/** Sincroniza a Steam de um usuário usando a API real. */
export function runSteamSync(userId: string) {
  const key = steamApiKey();
  return syncSteamLibrary(userId, (steamId) => fetchSteamOwnedGames(steamId, key, fetch));
}
