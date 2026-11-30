import { timingSafeEqual } from 'node:crypto';
import { db } from '@/lib/db';
import type { SteamLibraryResult } from '@/lib/steam/library';
import { syncSteamLibrary } from '@/lib/sync/steam-sync';

const MAX_USERS_PER_RUN = 200;
const DAY_MS = 24 * 3600_000;

export function isCronAuthorized(authorization: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !authorization) return false;
  const a = Buffer.from(authorization);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Sincroniza a Steam de quem está há mais de 24 h sem sincronizar (ou nunca sincronizou). */
export async function runDailySteamSync(
  fetchLibrary: (steamId: string) => Promise<SteamLibraryResult>,
  now: Date,
): Promise<{ synced: number }> {
  const cutoff = new Date(now.getTime() - DAY_MS);
  const never = await db.user.findMany({
    where: { syncs: { none: { store: 'STEAM' } } },
    select: { id: true },
    take: MAX_USERS_PER_RUN,
  });
  const stale = await db.storeSync.findMany({
    where: { store: 'STEAM', lastSyncedAt: { lt: cutoff } },
    orderBy: { lastSyncedAt: 'asc' },
    select: { userId: true },
    take: MAX_USERS_PER_RUN - never.length,
  });

  let synced = 0;
  for (const userId of [...never.map((u) => u.id), ...stale.map((s) => s.userId)]) {
    try {
      await syncSteamLibrary(userId, fetchLibrary);
      synced += 1;
    } catch (err) {
      console.error('steam daily sync failed', userId, err);
    }
  }
  return { synced };
}
