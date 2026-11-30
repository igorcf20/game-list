import type { SyncStatus } from '@prisma/client';
import { db } from '@/lib/db';
import { normalizeTitle } from '@/lib/titles';
import type { SteamLibraryResult } from '@/lib/steam/library';

const BATCH = 1000;

/**
 * Busca a biblioteca Steam do usuário e grava no banco.
 * Em PRIVATE ou ERROR a lista anterior é mantida e só o status muda.
 */
export async function syncSteamLibrary(
  userId: string,
  fetchLibrary: (steamId: string) => Promise<SteamLibraryResult>,
): Promise<{ status: SyncStatus; gameCount: number }> {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  const result = await fetchLibrary(user.steamId);
  const now = new Date();

  if (result.status !== 'OK') {
    const gameCount = await db.libraryEntry.count({ where: { userId, store: 'STEAM' } });
    const lastError = result.status === 'ERROR' ? result.error : null;
    await db.storeSync.upsert({
      where: { userId_store: { userId, store: 'STEAM' } },
      create: { userId, store: 'STEAM', status: result.status, lastSyncedAt: now, lastError, gameCount },
      update: { status: result.status, lastSyncedAt: now, lastError, gameCount },
    });
    return { status: result.status, gameCount };
  }

  const incoming = new Map(result.games.map((g) => [String(g.appId), g]));

  await db.$transaction(
    async (tx) => {
      const existing = await tx.libraryEntry.findMany({
        where: { userId, store: 'STEAM' },
        select: { id: true, storeGameId: true, title: true, coverUrl: true },
      });
      const existingIds = new Set(existing.map((e) => e.storeGameId));

      const removed = existing.filter((e) => !incoming.has(e.storeGameId)).map((e) => e.id);
      for (let i = 0; i < removed.length; i += BATCH) {
        await tx.libraryEntry.deleteMany({ where: { id: { in: removed.slice(i, i + BATCH) } } });
      }

      for (const e of existing) {
        const g = incoming.get(e.storeGameId);
        if (g && (g.title !== e.title || g.coverUrl !== e.coverUrl)) {
          await tx.libraryEntry.update({
            where: { id: e.id },
            data: { title: g.title, normalizedTitle: normalizeTitle(g.title), coverUrl: g.coverUrl },
          });
        }
      }

      const added = [...incoming.entries()].filter(([id]) => !existingIds.has(id));
      for (let i = 0; i < added.length; i += BATCH) {
        await tx.libraryEntry.createMany({
          data: added.slice(i, i + BATCH).map(([id, g]) => ({
            userId,
            store: 'STEAM' as const,
            storeGameId: id,
            title: g.title,
            normalizedTitle: normalizeTitle(g.title),
            coverUrl: g.coverUrl,
          })),
          skipDuplicates: true,
        });
      }

      await tx.storeSync.upsert({
        where: { userId_store: { userId, store: 'STEAM' } },
        create: { userId, store: 'STEAM', status: 'OK', lastSyncedAt: now, lastError: null, gameCount: incoming.size },
        update: { status: 'OK', lastSyncedAt: now, lastError: null, gameCount: incoming.size },
      });
    },
    { timeout: 30_000 },
  );

  return { status: 'OK', gameCount: incoming.size };
}
