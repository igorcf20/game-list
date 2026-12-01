import { db } from '@/lib/db';
import { fetchSteamReviewSummary, refreshSteamReviews, steamRatingKey } from '@/lib/steam/reviews';
import { syncStoreLibrary } from '@/lib/sync/store-sync';
import { makeUser, resetDb } from '../../helpers/db';

beforeEach(resetDb);
afterAll(() => db.$disconnect());

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const summary = (positive: number, total: number) => json({ success: 1, query_summary: { total_positive: positive, total_reviews: total } });
const ok = (...ids: string[]) => ({ status: 'OK' as const, games: ids.map((id) => ({ id, title: `G${id}`, coverUrl: null })) });

test('lê o resumo de avaliações', async () => {
  const calls: string[] = [];
  const f = (async (url: string) => (calls.push(url), summary(950, 1000))) as unknown as typeof fetch;
  expect(await fetchSteamReviewSummary('620', f)).toEqual({ positive: 950, total: 1000 });
  expect(calls[0]).toMatch(/^https:\/\/store\.steampowered\.com\/appreviews\/620\?json=1/);
});

test('resposta estranha vira null e id inválido nem consulta', async () => {
  const f = (async () => json({ success: 2 })) as unknown as typeof fetch;
  expect(await fetchSteamReviewSummary('620', f)).toBeNull();
  expect(await fetchSteamReviewSummary('../x', f)).toBeNull();
  const bad = (async () => json({ success: 1, query_summary: { total_positive: 10, total_reviews: 5 } })) as unknown as typeof fetch;
  expect(await fetchSteamReviewSummary('620', bad)).toBeNull();
});

test('atualiza apps das bibliotecas, uma vez por semana', async () => {
  const u = await makeUser();
  await syncStoreLibrary(u.id, 'STEAM', ok('620', '730'));
  await syncStoreLibrary(u.id, 'GOG', ok('999'));
  const asked: string[] = [];
  const f = (async (url: string) => {
    asked.push(url.match(/appreviews\/(\d+)/)![1]);
    return summary(80, 100);
  }) as unknown as typeof fetch;

  const t0 = new Date('2026-12-01T00:00:00Z');
  expect(await refreshSteamReviews(f, { now: t0 })).toEqual({ updated: 2, failed: 0 });
  expect(asked.sort()).toEqual(['620', '730']);
  expect(await refreshSteamReviews(f, { now: new Date('2026-12-05T00:00:00Z') })).toEqual({ updated: 0, failed: 0 });
  expect(await refreshSteamReviews(f, { now: new Date('2026-12-09T00:00:00Z') })).toEqual({ updated: 2, failed: 0 });
  expect(await db.steamReview.findUnique({ where: { appId: '620' } })).toMatchObject({ positive: 80, total: 100 });
});

test('falha de rede não grava e tenta de novo depois', async () => {
  const u = await makeUser();
  await syncStoreLibrary(u.id, 'STEAM', ok('620'));
  const down = (async () => json({}, 503)) as unknown as typeof fetch;
  expect(await refreshSteamReviews(down)).toEqual({ updated: 0, failed: 1 });
  expect(await db.steamReview.count()).toBe(0);
});

test('rótulos na escala da Steam', () => {
  expect(steamRatingKey(5, 9)).toBeNull();
  expect(steamRatingKey(980, 1000)).toBe('overwhelmingly_positive');
  expect(steamRatingKey(96, 100)).toBe('very_positive');
  expect(steamRatingKey(18, 20)).toBe('positive');
  expect(steamRatingKey(75, 100)).toBe('mostly_positive');
  expect(steamRatingKey(50, 100)).toBe('mixed');
  expect(steamRatingKey(30, 100)).toBe('mostly_negative');
  expect(steamRatingKey(1, 20)).toBe('negative');
  expect(steamRatingKey(10, 100)).toBe('very_negative');
  expect(steamRatingKey(10, 1000)).toBe('overwhelmingly_negative');
});
