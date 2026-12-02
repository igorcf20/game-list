import { STEAM_TIMEOUT_MS } from '@/lib/steam/openid';
export type SteamGame = { appId: number; title: string; coverUrl: string; playtimeMinutes: number; playtimeRecent: number };

export type SteamLibraryResult =
  | { status: 'OK'; games: SteamGame[] }
  | { status: 'PRIVATE' }
  | { status: 'ERROR'; error: string };

const ENDPOINT = 'https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/';

export function steamCoverUrl(appId: number): string {
  return `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/library_600x900.jpg`;
}

export async function fetchSteamOwnedGames(
  steamId: string,
  apiKey: string,
  fetchFn: typeof fetch,
): Promise<SteamLibraryResult> {
  const url = new URL(ENDPOINT);
  url.search = new URLSearchParams({
    key: apiKey,
    steamid: steamId,
    include_appinfo: '1',
    include_played_free_games: '1',
    format: 'json',
  }).toString();

  try {
    const res = await fetchFn(url.toString(), { signal: AbortSignal.timeout(STEAM_TIMEOUT_MS) });
    if (!res.ok) return { status: 'ERROR', error: `HTTP ${res.status}` };
    const data = await res.json();
    const response = data?.response;
    // Perfil com "Detalhes de jogos" privado: a Steam devolve response vazio, sem game_count.
    if (!response || typeof response.game_count !== 'number') return { status: 'PRIVATE' };
    const minutes = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0);
    const games: SteamGame[] = (response.games ?? []).map(
      (g: { appid: number; name?: string; playtime_forever?: number; playtime_2weeks?: number }) => ({
        appId: g.appid,
        title: g.name || `App ${g.appid}`,
        coverUrl: steamCoverUrl(g.appid),
        playtimeMinutes: minutes(g.playtime_forever),
        playtimeRecent: minutes(g.playtime_2weeks),
      }),
    );
    return { status: 'OK', games };
  } catch (err) {
    return { status: 'ERROR', error: err instanceof Error ? err.message : String(err) };
  }
}
