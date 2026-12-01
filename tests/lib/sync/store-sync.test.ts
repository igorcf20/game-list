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

test('falha registra a tentativa mas mantém a data da última lista boa', async () => {
  const u = await makeUser();
  const t1 = new Date('2026-12-01T10:00:00Z');
  const t2 = new Date('2026-12-02T10:00:00Z');
  await syncStoreLibrary(u.id, 'GOG', ok(g('1')), t1);
  await syncStoreLibrary(u.id, 'GOG', { status: 'LOGGED_OUT' }, t2);
  expect(await status(u.id)).toMatchObject({ status: 'LOGGED_OUT', lastSyncedAt: t1, lastAttemptAt: t2 });
});

test('falha na primeira vez: sem data de lista boa', async () => {
  const u = await makeUser();
  await syncStoreLibrary(u.id, 'GOG', { status: 'ERROR', error: 'x' });
  expect(await status(u.id)).toMatchObject({ lastSyncedAt: null });
});

test('guarda e atualiza o link da página do jogo', async () => {
  const u = await makeUser();
  await syncStoreLibrary(u.id, 'GOG', ok({ id: '1', title: 'Hades', coverUrl: null, storeUrl: 'https://www.gog.com/game/hades' }));
  expect((await rows(u.id))[0].storeUrl).toBe('https://www.gog.com/game/hades');
  await syncStoreLibrary(u.id, 'GOG', ok({ id: '1', title: 'Hades', coverUrl: null, storeUrl: 'https://www.gog.com/en/game/hades' }));
  expect((await rows(u.id))[0].storeUrl).toBe('https://www.gog.com/en/game/hades');
});
