import { Prisma, type Store } from '@prisma/client';
import { db } from '@/lib/db';
import { normalizeTitle } from '@/lib/titles';
import { apicalypseString, type IgdbClient } from './client';
import { GAME_FIELDS, upsertGames, type IgdbGame } from './game-row';

export type { IgdbGame };

// Fontes em external_games da IGDB onde o id da loja é confiável.
const EXTERNAL_SOURCE: Partial<Record<Store, number>> = { STEAM: 1, GOG: 5 };
const RETRY_UNMATCHED_MS = 30 * 24 * 3600_000;
const SEARCHES_PER_MULTIQUERY = 10;
const IDS_PER_QUERY = 100;

type Pending = { store: Store; storeGameId: string; title: string };

/**
 * Escolhe o jogo da IGDB pelo nome. Só aceita nome normalizado idêntico e sem empate:
 * na dúvida não junta (o card continua casando pelo nome, como antes).
 */
export function pickByName(title: string, candidates: IgdbGame[]): IgdbGame | null {
  const want = normalizeTitle(title);
  const exact = candidates.filter((c) => normalizeTitle(c.name) === want);
  return exact.length === 1 ? exact[0] : null;
}

/** Procura na IGDB os jogos de loja ainda não casados. Falha da IGDB não grava nada. */
export async function matchPendingGames(
  client: IgdbClient,
  opts: { limit?: number; now?: Date; deadline?: number; clock?: () => number } = {},
): Promise<{ checked: number; matched: number }> {
  const now = opts.now ?? new Date();
  const clock = opts.clock ?? Date.now;
  const pending = await db.$queryRaw<Pending[]>`
    SELECT e."store"::text AS "store", e."storeGameId", min(e."title") AS "title"
    FROM "LibraryEntry" e
    LEFT JOIN "StoreGameMatch" m ON m."store" = e."store" AND m."storeGameId" = e."storeGameId"
    WHERE m."store" IS NULL OR (m."igdbId" IS NULL AND m."checkedAt" < ${new Date(now.getTime() - RETRY_UNMATCHED_MS)})
    GROUP BY e."store", e."storeGameId", m."store"
    ORDER BY (m."store" IS NULL) DESC, max(e."addedAt") DESC
    LIMIT ${opts.limit ?? 200}`;
  if (pending.length === 0) return { checked: 0, matched: 0 };

  const games = new Map<number, IgdbGame>();
  const found = new Map<string, number>();
  const key = (p: Pick<Pending, 'store' | 'storeGameId'>) => `${p.store}:${p.storeGameId}`;
  const outOfTime = () => opts.deadline !== undefined && clock() >= opts.deadline;
  const done: Pending[] = [];

  // 1) Steam e GOG pelo id da loja.
  for (const [store, source] of Object.entries(EXTERNAL_SOURCE) as [Store, number][]) {
    const ids = pending.filter((p) => p.store === store && /^\d+$/.test(p.storeGameId)).map((p) => p.storeGameId);
    for (let i = 0; i < ids.length && !outOfTime(); i += IDS_PER_QUERY) {
      const chunk = ids.slice(i, i + IDS_PER_QUERY);
      const rows = await client.query<{ game?: number; uid?: string }[]>(
        'external_games',
        `fields game,uid; where external_game_source = ${source} & uid = (${chunk.map(apicalypseString).join(',')}); limit 500;`,
      );
      for (const r of rows) if (r.game && r.uid) found.set(`${store}:${r.uid}`, r.game);
    }
  }
  const missingDetails = [...new Set(found.values())];
  for (let i = 0; i < missingDetails.length && !outOfTime(); i += IDS_PER_QUERY) {
    const rows = await client.query<IgdbGame[]>(
      'games',
      `fields ${GAME_FIELDS}; where id = (${missingDetails.slice(i, i + IDS_PER_QUERY).join(',')}); limit 500;`,
    );
    for (const g of rows) games.set(g.id, g);
  }
  for (const p of pending) if (found.has(key(p)) && games.has(found.get(key(p))!)) done.push(p);

  // 2) O resto pelo nome, 10 buscas por pedido.
  const byName = pending.filter((p) => !done.includes(p));
  for (let i = 0; i < byName.length && !outOfTime(); i += SEARCHES_PER_MULTIQUERY) {
    const chunk = byName.slice(i, i + SEARCHES_PER_MULTIQUERY);
    const body = chunk
      .map(
        (p, j) =>
          `query games "q${j}" { search ${apicalypseString(p.title.slice(0, 200))}; fields ${GAME_FIELDS}; where version_parent = null; limit 10; };`,
      )
      .join('\n');
    const results = await client.query<{ name: string; result: IgdbGame[] }[]>('multiquery', body);
    chunk.forEach((p, j) => {
      const pick = pickByName(p.title, results.find((r) => r.name === `q${j}`)?.result ?? []);
      if (pick) {
        games.set(pick.id, pick);
        found.set(key(p), pick.id);
      } else {
        found.delete(key(p));
      }
      done.push(p);
    });
  }

  await save(done, found, games, now);
  return { checked: done.length, matched: done.filter((p) => found.has(key(p))).length };
}

async function save(done: Pending[], found: Map<string, number>, games: Map<number, IgdbGame>, now: Date) {
  if (done.length === 0) return;
  const usedIds = new Set(done.flatMap((p) => found.get(`${p.store}:${p.storeGameId}`) ?? []));
  const matchRows = done.map(
    (p) => Prisma.sql`(${p.store}::"Store", ${p.storeGameId}, ${found.get(`${p.store}:${p.storeGameId}`) ?? null}::int, ${now})`,
  );
  await upsertGames([...usedIds].map((id) => games.get(id)!), now);
  await db.$transaction([
    db.$executeRaw`
      INSERT INTO "StoreGameMatch" ("store", "storeGameId", "igdbId", "checkedAt") VALUES ${Prisma.join(matchRows)}
      ON CONFLICT ("store", "storeGameId") DO UPDATE SET "igdbId" = EXCLUDED."igdbId", "checkedAt" = EXCLUDED."checkedAt"`,
    db.$executeRaw`
      UPDATE "LibraryEntry" e SET "igdbId" = m."igdbId"
      FROM "StoreGameMatch" m
      WHERE m."store" = e."store" AND m."storeGameId" = e."storeGameId"
        AND m."checkedAt" = ${now} AND e."igdbId" IS DISTINCT FROM m."igdbId"`,
  ]);
}

/** Copia para as entradas de uma loja os vínculos que o cache já conhece (jogos novos de uma sincronização). */
export async function applyKnownMatches(tx: Prisma.TransactionClient, userId: string, store: Store) {
  await tx.$executeRaw`
    UPDATE "LibraryEntry" e SET "igdbId" = m."igdbId"
    FROM "StoreGameMatch" m
    WHERE e."userId" = ${userId} AND e."store" = ${store}::"Store"
      AND m."store" = e."store" AND m."storeGameId" = e."storeGameId"
      AND e."igdbId" IS DISTINCT FROM m."igdbId"`;
}

const REFRESH_AFTER_MS = 14 * 24 * 3600_000;

/** Atualiza notas e links dos jogos do cache com mais de 14 dias. */
export async function refreshStaleGames(client: IgdbClient, opts: { limit?: number; now?: Date } = {}) {
  const now = opts.now ?? new Date();
  const stale = await db.game.findMany({
    where: { updatedAt: { lt: new Date(now.getTime() - REFRESH_AFTER_MS) } },
    orderBy: { updatedAt: 'asc' },
    take: opts.limit ?? 500,
    select: { id: true },
  });
  let refreshed = 0;
  for (let i = 0; i < stale.length; i += IDS_PER_QUERY) {
    const ids = stale.slice(i, i + IDS_PER_QUERY).map((g) => g.id);
    const rows = await client.query<IgdbGame[]>('games', `fields ${GAME_FIELDS}; where id = (${ids.join(',')}); limit 500;`);
    await upsertGames(rows, now);
    refreshed += rows.length;
  }
  return { refreshed };
}

/** Traz para o cache os jogos parecidos (sugestões) dos jogos que estão em alguma biblioteca. */
export async function fetchMissingSimilar(client: IgdbClient, opts: { limit?: number; now?: Date } = {}) {
  const now = opts.now ?? new Date();
  const missing = await db.$queryRaw<{ id: number }[]>`
    SELECT DISTINCT s.id
    FROM "Game" g
    CROSS JOIN LATERAL unnest(g."similarIds") AS s(id)
    WHERE EXISTS (SELECT 1 FROM "LibraryEntry" e WHERE e."igdbId" = g."id")
      AND NOT EXISTS (SELECT 1 FROM "Game" x WHERE x."id" = s.id)
    LIMIT ${opts.limit ?? 300}`;
  let fetched = 0;
  for (let i = 0; i < missing.length; i += IDS_PER_QUERY) {
    const ids = missing.slice(i, i + IDS_PER_QUERY).map((m) => m.id);
    const rows = await client.query<IgdbGame[]>('games', `fields ${GAME_FIELDS}; where id = (${ids.join(',')}); limit 500;`);
    await upsertGames(rows, now);
    fetched += rows.length;
  }
  return { fetched };
}
