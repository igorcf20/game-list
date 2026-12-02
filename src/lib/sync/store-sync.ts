import { Prisma, type Store, type SyncStatus } from '@prisma/client';
import { db } from '@/lib/db';
import { normalizeTitle } from '@/lib/titles';
import { applyKnownMatches } from '@/lib/igdb/match';

const BATCH = 1000;

export type StoreGame = {
  id: string;
  title: string;
  coverUrl: string | null;
  storeUrl?: string | null;
  playtimeMinutes?: number | null;
  playtimeRecent?: number | null;
};

export type StoreLibraryResult =
  | { status: 'OK'; games: StoreGame[] }
  | { status: 'PRIVATE' }
  | { status: 'LOGGED_OUT' }
  | { status: 'ERROR'; error: string };

/**
 * Grava a biblioteca de uma loja. Em PRIVATE, LOGGED_OUT ou ERROR a lista anterior
 * é mantida e só o status da loja muda.
 */
export async function syncStoreLibrary(
  userId: string,
  store: Store,
  result: StoreLibraryResult,
  now: Date = new Date(),
): Promise<{ status: SyncStatus; gameCount: number }> {
  if (result.status !== 'OK') {
    return recordFailure(userId, store, result.status, result.status === 'ERROR' ? result.error : null, now);
  }

  const incoming = new Map(result.games.map((g) => [g.id, g]));
  try {
    await writeLibrary(userId, store, incoming, now);
  } catch (err) {
    console.error('store sync write failed', store, userId, err);
    return recordFailure(userId, store, 'ERROR', err instanceof Error ? err.message.slice(0, 500) : String(err), now);
  }
  return { status: 'OK', gameCount: incoming.size };
}

async function recordFailure(
  userId: string,
  store: Store,
  status: 'PRIVATE' | 'LOGGED_OUT' | 'ERROR',
  lastError: string | null,
  now: Date,
) {
  const gameCount = await db.libraryEntry.count({ where: { userId, store } });
  await db.storeSync.upsert({
    where: { userId_store: { userId, store } },
    // lastSyncedAt fica como estava: a lista mostrada continua sendo a da última vez que deu certo.
    create: { userId, store, status, lastAttemptAt: now, lastError, gameCount },
    update: { status, lastAttemptAt: now, lastError, gameCount },
  });
  return { status, gameCount };
}

async function writeLibrary(userId: string, store: Store, incoming: Map<string, StoreGame>, now: Date) {
  await db.$transaction(
    async (tx) => {
      const existing = await tx.libraryEntry.findMany({
        where: { userId, store },
        select: { id: true, storeGameId: true, title: true, coverUrl: true, storeUrl: true, playtimeMinutes: true, playtimeRecent: true },
      });
      const existingIds = new Set(existing.map((e) => e.storeGameId));

      const removed = existing.filter((e) => !incoming.has(e.storeGameId)).map((e) => e.id);
      for (let i = 0; i < removed.length; i += BATCH) {
        await tx.libraryEntry.deleteMany({ where: { id: { in: removed.slice(i, i + BATCH) } } });
      }

      const changed = existing.flatMap((e) => {
        const g = incoming.get(e.storeGameId);
        return g &&
          (g.title !== e.title ||
            g.coverUrl !== e.coverUrl ||
            (g.storeUrl ?? null) !== e.storeUrl ||
            (g.playtimeMinutes ?? null) !== e.playtimeMinutes ||
            (g.playtimeRecent ?? null) !== e.playtimeRecent)
          ? [{ ...g, id: e.id }]
          : [];
      });
      for (let i = 0; i < changed.length; i += BATCH) {
        const rows = changed
          .slice(i, i + BATCH)
          .map(
            (c) =>
              Prisma.sql`(${c.id}, ${c.title}, ${normalizeTitle(c.title)}, ${c.coverUrl}, ${c.storeUrl ?? null}, ${c.playtimeMinutes ?? null}::int, ${c.playtimeRecent ?? null}::int)`,
          );
        await tx.$executeRaw`
          UPDATE "LibraryEntry" AS e
          SET "title" = v.title, "normalizedTitle" = v.normalized, "coverUrl" = v.cover, "storeUrl" = v.link,
            "playtimeMinutes" = v.played, "playtimeRecent" = v.recent
          FROM (VALUES ${Prisma.join(rows)}) AS v(id, title, normalized, cover, link, played, recent)
          WHERE e."id" = v.id`;
      }

      const added = [...incoming.entries()].filter(([id]) => !existingIds.has(id));
      for (let i = 0; i < added.length; i += BATCH) {
        await tx.libraryEntry.createMany({
          data: added.slice(i, i + BATCH).map(([id, g]) => ({
            userId,
            store,
            storeGameId: id,
            title: g.title,
            normalizedTitle: normalizeTitle(g.title),
            coverUrl: g.coverUrl,
            storeUrl: g.storeUrl ?? null,
            playtimeMinutes: g.playtimeMinutes ?? null,
            playtimeRecent: g.playtimeRecent ?? null,
          })),
          skipDuplicates: true,
        });
      }

      await applyKnownMatches(tx, userId, store);

      await tx.storeSync.upsert({
        where: { userId_store: { userId, store } },
        create: { userId, store, status: 'OK', lastSyncedAt: now, lastAttemptAt: now, lastError: null, gameCount: incoming.size },
        update: { status: 'OK', lastSyncedAt: now, lastAttemptAt: now, lastError: null, gameCount: incoming.size },
      });
    },
    { timeout: 30_000 },
  );
}
