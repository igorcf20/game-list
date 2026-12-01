import { db } from '@/lib/db';
import { setGrouping } from '@/lib/library/grouping';
import { unifyEntries } from '@/lib/library/query';
import { syncStoreLibrary } from '@/lib/sync/store-sync';
import { makeUser, resetDb } from '../../helpers/db';

beforeEach(resetDb);
afterAll(() => db.$disconnect());

const ok = (...games: [string, string][]) => ({ status: 'OK' as const, games: games.map(([id, title]) => ({ id, title, coverUrl: null })) });
const library = async (userId: string) =>
  unifyEntries(await db.libraryEntry.findMany({ where: { userId }, include: { game: true } }));
const ids = async (userId: string) => (await db.libraryEntry.findMany({ where: { userId }, orderBy: { storeGameId: 'asc' } })).map((e) => e.id);

test('juntar dois jogos com nomes diferentes vira um card', async () => {
  const u = await makeUser();
  await syncStoreLibrary(u.id, 'STEAM', ok(['1', 'GTA V']));
  await syncStoreLibrary(u.id, 'EPIC', ok(['2', 'Grand Theft Auto V']));
  expect(await library(u.id)).toHaveLength(2);
  expect(await setGrouping(u.id, 'merge', await ids(u.id))).toBe(true);
  expect(await library(u.id)).toHaveLength(1);
});

test('separar e voltar ao automático', async () => {
  const u = await makeUser();
  await syncStoreLibrary(u.id, 'STEAM', ok(['1', 'Hades']));
  await syncStoreLibrary(u.id, 'EPIC', ok(['2', 'Hades']));
  expect(await library(u.id)).toHaveLength(1);
  expect(await setGrouping(u.id, 'split', await ids(u.id))).toBe(true);
  expect(await library(u.id)).toHaveLength(2);
  expect(await setGrouping(u.id, 'reset', await ids(u.id))).toBe(true);
  expect(await library(u.id)).toHaveLength(1);
});

test('escolha manual sobrevive a uma nova sincronização', async () => {
  const u = await makeUser();
  await syncStoreLibrary(u.id, 'STEAM', ok(['1', 'GTA V']));
  await syncStoreLibrary(u.id, 'EPIC', ok(['2', 'Grand Theft Auto V']));
  await setGrouping(u.id, 'merge', await ids(u.id));
  await syncStoreLibrary(u.id, 'STEAM', ok(['1', 'Grand Theft Auto V: Premium']));
  expect(await library(u.id)).toHaveLength(1);
});

test('entrada de outro usuário: nada muda', async () => {
  const a = await makeUser('1');
  const b = await makeUser('2');
  await syncStoreLibrary(a.id, 'STEAM', ok(['1', 'A']));
  await syncStoreLibrary(b.id, 'STEAM', ok(['2', 'B']));
  const mixed = [...(await ids(a.id)), ...(await ids(b.id))];
  expect(await setGrouping(a.id, 'merge', mixed)).toBe(false);
  expect(await db.libraryEntry.count({ where: { groupKey: { not: null } } })).toBe(0);
});

test('entradas inválidas são recusadas', async () => {
  const u = await makeUser();
  await syncStoreLibrary(u.id, 'STEAM', ok(['1', 'A']));
  const [one] = await ids(u.id);
  expect(await setGrouping(u.id, 'merge', [one])).toBe(false);
  expect(await setGrouping(u.id, 'merge', 'x')).toBe(false);
  expect(await setGrouping(u.id, 'merge', [1, 2])).toBe(false);
  expect(await setGrouping(u.id, 'merge', Array(201).fill(one))).toBe(false);
  expect(await setGrouping(u.id, 'delete' as never, [one, one])).toBe(false);
});
