import type { SyncStatus } from '@prisma/client';
import { db } from '@/lib/db';
import type { SteamLibraryResult } from '@/lib/steam/library';
import { syncStoreLibrary } from '@/lib/sync/store-sync';

/** Busca a biblioteca Steam do usuário e grava com a sincronização genérica. */
export async function syncSteamLibrary(
  userId: string,
  fetchLibrary: (steamId: string) => Promise<SteamLibraryResult>,
): Promise<{ status: SyncStatus; gameCount: number }> {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  const result = await fetchLibrary(user.steamId);
  if (result.status !== 'OK') return syncStoreLibrary(userId, 'STEAM', result);
  return syncStoreLibrary(userId, 'STEAM', {
    status: 'OK',
    games: result.games.map((g) => ({
      id: String(g.appId),
      title: g.title,
      coverUrl: g.coverUrl,
      playtimeMinutes: g.playtimeMinutes,
      playtimeRecent: g.playtimeRecent,
    })),
  });
}
