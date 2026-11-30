import { STEAM_TIMEOUT_MS } from '@/lib/steam/openid';
export type SteamProfile = { displayName: string; avatarUrl: string | null };

export async function fetchSteamProfile(
  steamId: string,
  apiKey: string,
  fetchFn: typeof fetch,
): Promise<SteamProfile> {
  const fallback = { displayName: steamId, avatarUrl: null };
  const url = new URL('https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/');
  url.search = new URLSearchParams({ key: apiKey, steamids: steamId }).toString();
  try {
    const res = await fetchFn(url.toString(), { signal: AbortSignal.timeout(STEAM_TIMEOUT_MS) });
    if (!res.ok) return fallback;
    const data = await res.json();
    const player = data?.response?.players?.[0];
    if (!player) return fallback;
    return { displayName: player.personaname ?? steamId, avatarUrl: player.avatarfull ?? null };
  } catch {
    return fallback;
  }
}
