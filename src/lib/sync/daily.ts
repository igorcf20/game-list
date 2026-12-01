import { timingSafeEqual } from 'node:crypto';
import { db } from '@/lib/db';
import type { SteamLibraryResult } from '@/lib/steam/library';
import { syncSteamLibrary } from '@/lib/sync/steam-sync';

// Margem abaixo de 24 h: a rodada diária pega quem foi sincronizado na rodada de ontem,
// mesmo que tenha sido alguns segundos depois do horário.
const STALE_AFTER_MS = 20 * 3600_000;
// Tempo de trabalho por execução, abaixo do maxDuration (300 s) da rota.
const DEFAULT_BUDGET_MS = 240_000;
const CONCURRENCY = 5;

export function isCronAuthorized(authorization: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !authorization) return false;
  const a = Buffer.from(authorization);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Sincroniza a Steam de quem nunca sincronizou e de quem está há mais de 20 h sem sincronizar,
 * os mais atrasados primeiro, até acabar a lista ou o tempo da rodada.
 */
export async function runDailySteamSync(
  fetchLibrary: (steamId: string) => Promise<SteamLibraryResult>,
  now: Date,
  opts: { budgetMs?: number; clock?: () => number } = {},
): Promise<{ synced: number }> {
  const clock = opts.clock ?? Date.now;
  const deadline = clock() + (opts.budgetMs ?? DEFAULT_BUDGET_MS);
  const cutoff = new Date(now.getTime() - STALE_AFTER_MS);

  const never = await db.user.findMany({ where: { syncs: { none: { store: 'STEAM' } } }, select: { id: true } });
  const stale = await db.storeSync.findMany({
    where: { store: 'STEAM', lastAttemptAt: { lt: cutoff } },
    orderBy: { lastAttemptAt: 'asc' },
    select: { userId: true },
  });
  const queue = [...never.map((u) => u.id), ...stale.map((s) => s.userId)];

  let synced = 0;
  const worker = async () => {
    while (queue.length > 0 && clock() < deadline) {
      const userId = queue.shift()!;
      try {
        await syncSteamLibrary(userId, fetchLibrary);
        synced += 1;
      } catch (err) {
        console.error('steam daily sync failed', userId, err);
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return { synced };
}
