import { Prisma } from '@prisma/client';
import { db } from '@/lib/db';

const TIMEOUT_MS = 10_000;
const REFRESH_AFTER_MS = 7 * 24 * 3600_000;
const CONCURRENCY = 4;

export type ReviewSummary = { positive: number; total: number };

/** Resumo público das avaliações de um app (mesmo endpoint da página da loja; não precisa de chave). */
export async function fetchSteamReviewSummary(appId: string, fetchFn: typeof fetch): Promise<ReviewSummary | null> {
  if (!/^\d{1,10}$/.test(appId)) return null;
  const url = `https://store.steampowered.com/appreviews/${appId}?json=1&language=all&purchase_type=all&num_per_page=0&filter=summary`;
  const res = await fetchFn(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`steam reviews ${res.status}`);
  const body = (await res.json()) as { success?: number; query_summary?: { total_positive?: number; total_reviews?: number } };
  const q = body.query_summary;
  if (body.success !== 1 || !q) return null;
  const positive = Number(q.total_positive);
  const total = Number(q.total_reviews);
  if (!Number.isInteger(positive) || !Number.isInteger(total) || positive < 0 || total < positive) return null;
  return { positive, total };
}

/** Atualiza as avaliações dos apps da Steam que estão em alguma biblioteca, as mais velhas primeiro. */
export async function refreshSteamReviews(
  fetchFn: typeof fetch,
  opts: { limit?: number; now?: Date; deadline?: number; clock?: () => number } = {},
): Promise<{ updated: number; failed: number }> {
  const now = opts.now ?? new Date();
  const clock = opts.clock ?? Date.now;
  const due = await db.$queryRaw<{ appId: string }[]>`
    SELECT DISTINCT e."storeGameId" AS "appId", r."fetchedAt"
    FROM "LibraryEntry" e
    LEFT JOIN "SteamReview" r ON r."appId" = e."storeGameId"
    WHERE e."store" = 'STEAM' AND (r."appId" IS NULL OR r."fetchedAt" < ${new Date(now.getTime() - REFRESH_AFTER_MS)})
    ORDER BY r."fetchedAt" ASC NULLS FIRST
    LIMIT ${opts.limit ?? 200}`;

  const queue = due.map((d) => d.appId);
  const results: { appId: string; s: ReviewSummary | null }[] = [];
  let failed = 0;
  const worker = async () => {
    while (queue.length > 0 && (opts.deadline === undefined || clock() < opts.deadline)) {
      const appId = queue.shift()!;
      try {
        results.push({ appId, s: await fetchSteamReviewSummary(appId, fetchFn) });
      } catch {
        failed += 1; // tenta de novo na próxima rodada
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  // Sem avaliações (ou app removido) também é gravado, como zero, para não perguntar de novo toda hora.
  if (results.length > 0) {
    const rows = results.map((r) => Prisma.sql`(${r.appId}, ${r.s?.positive ?? 0}, ${r.s?.total ?? 0}, ${now})`);
    await db.$executeRaw`
      INSERT INTO "SteamReview" ("appId", "positive", "total", "fetchedAt") VALUES ${Prisma.join(rows)}
      ON CONFLICT ("appId") DO UPDATE SET "positive" = EXCLUDED."positive", "total" = EXCLUDED."total", "fetchedAt" = EXCLUDED."fetchedAt"`;
  }
  return { updated: results.length, failed };
}

export { steamRatingKey, type SteamRatingKey } from './rating';
