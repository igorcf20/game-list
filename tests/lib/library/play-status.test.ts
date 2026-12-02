import { db } from '@/lib/db';
import { setPlayStatus, setUserScore } from '@/lib/library/grouping';
import { parseStatusFilter, statusFilterSlug, strongestStatus } from '@/lib/library/play-status';
import { syncStoreLibrary } from '@/lib/sync/store-sync';
import { makeUser, resetDb } from '../../helpers/db';

beforeEach(resetDb);
afterAll(() => db.$disconnect());

const ok = (...games: [string, string][]) => ({ status: 'OK' as const, games: games.map(([id, title]) => ({ id, title, coverUrl: null })) });

test('slug da URL vai e volta; valor estranho vira "sem filtro"', () => {
  for (const f of ['WANT', 'PLAYING', 'FINISHED', 'ABANDONED', 'NONE'] as const) expect(parseStatusFilter(statusFilterSlug(f))).toBe(f);
  expect(parseStatusFilter('WANT')).toBeNull();
  expect(parseStatusFilter(undefined)).toBeNull();
});

test('o status mais forte vence', () => {
  expect(strongestStatus([null, 'WANT', 'PLAYING', 'FINISHED'])).toBe('PLAYING');
  expect(strongestStatus([null, null])).toBeNull();
});

test('marca todas as entradas do card e sobrevive a uma nova sincronização', async () => {
  const u = await makeUser();
  await syncStoreLibrary(u.id, 'STEAM', ok(['1', 'Hades']));
  await syncStoreLibrary(u.id, 'EPIC', ok(['2', 'Hades']));
  const ids = (await db.libraryEntry.findMany({ where: { userId: u.id } })).map((e) => e.id);
  expect(await setPlayStatus(u.id, ids, 'PLAYING')).toBe(true);
  await syncStoreLibrary(u.id, 'STEAM', ok(['1', 'Hades: Edição nova']));
  const after = await db.libraryEntry.findMany({ where: { userId: u.id } });
  expect(after.map((e) => e.playStatus)).toEqual(['PLAYING', 'PLAYING']);
  expect(await setPlayStatus(u.id, ids, null)).toBe(true);
  expect((await db.libraryEntry.findMany({ where: { userId: u.id } })).map((e) => e.playStatus)).toEqual([null, null]);
});

test('recusa status inválido e entradas de outra pessoa', async () => {
  const a = await makeUser('1');
  const b = await makeUser('2');
  await syncStoreLibrary(a.id, 'STEAM', ok(['1', 'Hades']));
  const [entry] = await db.libraryEntry.findMany({ where: { userId: a.id } });
  expect(await setPlayStatus(b.id, [entry.id], 'FINISHED')).toBe(false);
  expect(await setPlayStatus(a.id, [entry.id], 'ZERADO')).toBe(false);
  expect(await setPlayStatus(a.id, 'x', 'FINISHED')).toBe(false);
  expect((await db.libraryEntry.findUniqueOrThrow({ where: { id: entry.id } })).playStatus).toBeNull();
});

test('nota do jogador: 1 a 10 inteira, só nos jogos dele, e sobrevive à sincronização', async () => {
  const a = await makeUser('1');
  const b = await makeUser('2');
  await syncStoreLibrary(a.id, 'STEAM', ok(['1', 'Hades']));
  await syncStoreLibrary(a.id, 'EPIC', ok(['2', 'Hades']));
  const ids = (await db.libraryEntry.findMany({ where: { userId: a.id } })).map((e) => e.id);
  for (const bad of [0, 11, 7.5, '9', NaN]) expect(await setUserScore(a.id, ids, bad)).toBe(false);
  expect(await setUserScore(b.id, ids, 9)).toBe(false);
  const now = new Date('2026-12-02T12:00:00Z');
  expect(await setUserScore(a.id, ids, 9, now)).toBe(true);
  await syncStoreLibrary(a.id, 'STEAM', ok(['1', 'Hades']));
  const rows = await db.libraryEntry.findMany({ where: { userId: a.id } });
  expect(rows.map((e) => [e.userScore, e.scoredAt?.toISOString()])).toEqual([
    [9, now.toISOString()],
    [9, now.toISOString()],
  ]);
  expect(await setUserScore(a.id, ids, null)).toBe(true);
  expect((await db.libraryEntry.findMany({ where: { userId: a.id } })).map((e) => [e.userScore, e.scoredAt])).toEqual([
    [null, null],
    [null, null],
  ]);
});

test('o banco recusa nota fora de 1 a 10 mesmo sem passar pelo app', async () => {
  const a = await makeUser();
  await syncStoreLibrary(a.id, 'STEAM', ok(['1', 'Hades']));
  await expect(db.libraryEntry.updateMany({ where: { userId: a.id }, data: { userScore: 42 } })).rejects.toThrow();
});
