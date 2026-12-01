import { db } from '@/lib/db';
import { syncStoreLibrary, type StoreGame } from '@/lib/sync/store-sync';
import { makeUser, resetDb } from '../../helpers/db';

beforeEach(resetDb);
afterAll(() => db.$disconnect());

const g = (id: string, title = `Game ${id}`): StoreGame => ({ id, title, coverUrl: null });
const ok = (...games: StoreGame[]) => ({ status: 'OK' as const, games });
const rows = (userId: string, store: 'GOG' | 'STEAM' = 'GOG') =>
  db.libraryEntry.findMany({ where: { userId, store }, orderBy: { storeGameId: 'asc' } });
const status = (userId: string) => db.storeSync.findUnique({ where: { userId_store: { userId, store: 'GOG' } } });

test('grava jogos da GOG e o status', async () => {
  const u = await makeUser();
  expect(await syncStoreLibrary(u.id, 'GOG', ok(g('1', 'Disco Elysium'), g('2')))).toEqual({ status: 'OK', gameCount: 2 });
  expect((await rows(u.id)).map((e) => [e.storeGameId, e.normalizedTitle, e.coverUrl])).toEqual([
    ['1', 'disco elysium', null],
    ['2', 'game 2', null],
  ]);
  expect(await status(u.id)).toMatchObject({ status: 'OK', gameCount: 2 });
});

test('repetir não duplica e removido some', async () => {
  const u = await makeUser();
  await syncStoreLibrary(u.id, 'GOG', ok(g('1'), g('2')));
  await syncStoreLibrary(u.id, 'GOG', ok(g('1')));
  expect((await rows(u.id)).map((e) => e.storeGameId)).toEqual(['1']);
});

test('LOGGED_OUT mantém a lista e marca o status', async () => {
  const u = await makeUser();
  await syncStoreLibrary(u.id, 'GOG', ok(g('1')));
  expect(await syncStoreLibrary(u.id, 'GOG', { status: 'LOGGED_OUT' })).toEqual({ status: 'LOGGED_OUT', gameCount: 1 });
  expect(await rows(u.id)).toHaveLength(1);
  expect(await status(u.id)).toMatchObject({ status: 'LOGGED_OUT', lastError: null });
});

test('ERROR mantém a lista e guarda a mensagem', async () => {
  const u = await makeUser();
  await syncStoreLibrary(u.id, 'GOG', ok(g('1')));
  await syncStoreLibrary(u.id, 'GOG', { status: 'ERROR', error: 'HTTP 500' });
  expect(await rows(u.id)).toHaveLength(1);
  expect(await status(u.id)).toMatchObject({ status: 'ERROR', lastError: 'HTTP 500' });
});

test('sincronizar a GOG não mexe na Steam', async () => {
  const u = await makeUser();
  await syncStoreLibrary(u.id, 'STEAM', ok(g('620', 'Portal 2')));
  await syncStoreLibrary(u.id, 'GOG', ok());
  expect(await rows(u.id, 'STEAM')).toHaveLength(1);
});

test('título alterado é atualizado mesmo sem capa', async () => {
  const u = await makeUser();
  await syncStoreLibrary(u.id, 'GOG', ok(g('1', 'Velho')));
  await syncStoreLibrary(u.id, 'GOG', ok(g('1', 'Novo')));
  expect((await rows(u.id))[0]).toMatchObject({ title: 'Novo', normalizedTitle: 'novo', coverUrl: null });
});
