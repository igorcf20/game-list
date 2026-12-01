import { Prisma, type SyncStatus } from '@prisma/client';
import { db } from '@/lib/db';
import { normalizeTitle } from '@/lib/titles';
import type { SteamGame, SteamLibraryResult } from '@/lib/steam/library';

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
    return recordFailure(userId, result.status, result.status === 'ERROR' ? result.error : null, now);
  }

  const incoming = new Map(result.games.map((g) => [String(g.appId), g]));

  try {
    await writeLibrary(userId, incoming, now);
  } catch (err) {
    console.error('steam sync write failed', userId, err);
    return recordFailure(userId, 'ERROR', err instanceof Error ? err.message.slice(0, 500) : String(err), now);
  }

  return { status: 'OK', gameCount: incoming.size };
}

async function recordFailure(userId: string, status: 'PRIVATE' | 'ERROR', lastError: string | null, now: Date) {
  const gameCount = await db.libraryEntry.count({ where: { userId, store: 'STEAM' } });
  await db.storeSync.upsert({
    where: { userId_store: { userId, store: 'STEAM' } },
    create: { userId, store: 'STEAM', status, lastSyncedAt: now, lastError, gameCount },
    update: { status, lastSyncedAt: now, lastError, gameCount },
  });
  return { status, gameCount };
}

async function writeLibrary(userId: string, incoming: Map<string, SteamGame>, now: Date) {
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

      const changed = existing.flatMap((e) => {
        const g = incoming.get(e.storeGameId);
        return g && (g.title !== e.title || g.coverUrl !== e.coverUrl) ? [{ id: e.id, ...g }] : [];
      });
      for (let i = 0; i < changed.length; i += BATCH) {
        const rows = changed
          .slice(i, i + BATCH)
          .map((c) => Prisma.sql`(${c.id}, ${c.title}, ${normalizeTitle(c.title)}, ${c.coverUrl})`);
        await tx.$executeRaw`
          UPDATE "LibraryEntry" AS e
          SET "title" = v.title, "normalizedTitle" = v.normalized, "coverUrl" = v.cover
          FROM (VALUES ${Prisma.join(rows)}) AS v(id, title, normalized, cover)
          WHERE e."id" = v.id`;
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
}
