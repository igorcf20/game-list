import { db } from '@/lib/db';
import { syncSteamLibrary } from '@/lib/sync/steam-sync';
import type { SteamGame, SteamLibraryResult } from '@/lib/steam/library';
import { makeUser, resetDb } from '../../helpers/db';

const game = (appId: number, title = `Game ${appId}`): SteamGame => ({
  appId,
  title,
  coverUrl: `https://cdn/${appId}.jpg`,
});
const okWith = (...games: SteamGame[]) => async (): Promise<SteamLibraryResult> => ({ status: 'OK', games });

beforeEach(resetDb);
afterAll(() => db.$disconnect());

const entries = (userId: string) => db.libraryEntry.findMany({ where: { userId }, orderBy: { storeGameId: 'asc' } });
const syncRow = (userId: string) => db.storeSync.findUnique({ where: { userId_store: { userId, store: 'STEAM' } } });

test('OK grava jogos e StoreSync', async () => {
  const u = await makeUser();
  const r = await syncSteamLibrary(u.id, okWith(game(620, 'Portal 2'), game(400, 'Portal®')));
  expect(r).toEqual({ status: 'OK', gameCount: 2 });
  const rows = await entries(u.id);
  expect(rows.map((e) => [e.store, e.storeGameId, e.normalizedTitle])).toEqual([
    ['STEAM', '400', 'portal'],
    ['STEAM', '620', 'portal 2'],
  ]);
  expect(await syncRow(u.id)).toMatchObject({ status: 'OK', gameCount: 2, lastError: null });
});

test('rodar duas vezes não duplica', async () => {
  const u = await makeUser();
  await syncSteamLibrary(u.id, okWith(game(1), game(2)));
  await syncSteamLibrary(u.id, okWith(game(1), game(2)));
  expect(await entries(u.id)).toHaveLength(2);
});

test('título que mudou na Steam é atualizado', async () => {
  const u = await makeUser();
  await syncSteamLibrary(u.id, okWith(game(1, 'Velho')));
  await syncSteamLibrary(u.id, okWith(game(1, 'Novo Nome')));
  expect((await entries(u.id))[0]).toMatchObject({ title: 'Novo Nome', normalizedTitle: 'novo nome' });
});

test('jogo que saiu da conta é removido', async () => {
  const u = await makeUser();
  await syncSteamLibrary(u.id, okWith(game(620), game(400)));
  await syncSteamLibrary(u.id, okWith(game(620)));
  expect((await entries(u.id)).map((e) => e.storeGameId)).toEqual(['620']);
});

test('ERROR mantém a biblioteca anterior', async () => {
  const u = await makeUser();
  await syncSteamLibrary(u.id, okWith(game(1), game(2)));
  const r = await syncSteamLibrary(u.id, async () => ({ status: 'ERROR', error: 'HTTP 503' }));
  expect(r).toEqual({ status: 'ERROR', gameCount: 2 });
  expect(await entries(u.id)).toHaveLength(2);
  expect(await syncRow(u.id)).toMatchObject({ status: 'ERROR', lastError: 'HTTP 503', gameCount: 2 });
});

test('PRIVATE mantém a biblioteca anterior e marca PRIVATE', async () => {
  const u = await makeUser();
  await syncSteamLibrary(u.id, okWith(game(1)));
  const r = await syncSteamLibrary(u.id, async () => ({ status: 'PRIVATE' }));
  expect(r).toEqual({ status: 'PRIVATE', gameCount: 1 });
  expect(await entries(u.id)).toHaveLength(1);
  expect(await syncRow(u.id)).toMatchObject({ status: 'PRIVATE', gameCount: 1 });
});

test('5.000 jogos em menos de 10 s', async () => {
  const u = await makeUser();
  const many = Array.from({ length: 5000 }, (_, i) => game(i + 1));
  const t0 = Date.now();
  await syncSteamLibrary(u.id, okWith(...many));
  expect(Date.now() - t0).toBeLessThan(10_000);
  expect(await db.libraryEntry.count({ where: { userId: u.id } })).toBe(5000);
}, 20_000);

test('não mexe em entradas de outras lojas', async () => {
  const u = await makeUser();
  await db.libraryEntry.create({
    data: { userId: u.id, store: 'GOG', storeGameId: 'g1', title: 'Hades', normalizedTitle: 'hades' },
  });
  await syncSteamLibrary(u.id, okWith(game(1)));
  expect(await db.libraryEntry.count({ where: { userId: u.id, store: 'GOG' } })).toBe(1);
});
