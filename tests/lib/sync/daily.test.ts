import { db } from '@/lib/db';
import { isCronAuthorized, runDailySteamSync } from '@/lib/sync/daily';
import { deleteAccount } from '@/lib/account';
import { makeUser, resetDb } from '../../helpers/db';

beforeEach(resetDb);
afterAll(() => db.$disconnect());

const HOUR = 3600_000;

test('cron sem o segredo é recusado', () => {
  expect(isCronAuthorized(null)).toBe(false);
  expect(isCronAuthorized('Bearer errado')).toBe(false);
  expect(isCronAuthorized('Bearer cron-test')).toBe(true);
});

test('cron sincroniza só quem não sincroniza há mais de 24 h, e quem nunca sincronizou', async () => {
  const now = new Date('2026-12-01T06:00:00Z');
  const old = await makeUser('1');
  const fresh = await makeUser('2');
  await makeUser('3'); // nunca sincronizou
  await db.storeSync.createMany({
    data: [
      { userId: old.id, store: 'STEAM', status: 'OK', lastAttemptAt: new Date(+now - 30 * HOUR), gameCount: 0 },
      { userId: fresh.id, store: 'STEAM', status: 'OK', lastAttemptAt: new Date(+now - 1 * HOUR), gameCount: 0 },
    ],
  });
  const seen: string[] = [];
  const r = await runDailySteamSync(async (steamId) => {
    seen.push(steamId);
    return { status: 'OK', games: [] };
  }, now);
  expect(seen.sort()).toEqual(['1', '3']);
  expect(r).toEqual({ synced: 2 });
});

test('quem sincronizou há 23 h 59 min entra na rodada do dia seguinte', async () => {
  const now = new Date('2026-12-01T06:00:00Z');
  const u = await makeUser('1');
  await db.storeSync.create({
    data: { userId: u.id, store: 'STEAM', status: 'OK', lastAttemptAt: new Date(+now - 24 * HOUR + 60_000), gameCount: 0 },
  });
  expect(await runDailySteamSync(async () => ({ status: 'OK', games: [] }), now)).toEqual({ synced: 1 });
});

test('cron não tem teto fixo de usuários: 205 atrasados são todos sincronizados, os mais antigos primeiro', async () => {
  const now = new Date('2026-12-01T06:00:00Z');
  for (let i = 0; i < 205; i++) {
    const u = await makeUser(String(1000 + i));
    await db.storeSync.create({
      data: { userId: u.id, store: 'STEAM', status: 'OK', lastAttemptAt: new Date(+now - (100 + i) * HOUR), gameCount: 0 },
    });
  }
  const seen: string[] = [];
  await runDailySteamSync(async (steamId) => {
    seen.push(steamId);
    return { status: 'OK', games: [] };
  }, now);
  expect(seen).toHaveLength(205);
  expect(seen[0]).toBe('1204');
}, 30_000);

test('para quando o tempo da rodada acaba', async () => {
  await makeUser('1');
  await makeUser('2');
  let t = 0;
  const r = await runDailySteamSync(
    async () => ({ status: 'OK', games: [] }),
    new Date(),
    { budgetMs: 100, clock: () => (t += 80) },
  );
  expect(r).toEqual({ synced: 1 });
});

test('falha de um usuário não interrompe os outros', async () => {
  await makeUser('1');
  await makeUser('2');
  const r = await runDailySteamSync(async (steamId) => {
    if (steamId === '1') throw new Error('boom');
    return { status: 'OK', games: [] };
  }, new Date());
  expect(r).toEqual({ synced: 1 });
});

test('apagar conta remove usuário, entradas e StoreSync', async () => {
  const u = await makeUser();
  const other = await makeUser('9');
  await db.libraryEntry.create({
    data: { userId: u.id, store: 'STEAM', storeGameId: '1', title: 'A', normalizedTitle: 'a' },
  });
  await db.storeSync.create({ data: { userId: u.id, store: 'STEAM', status: 'OK', lastSyncedAt: new Date(), gameCount: 1 } });
  await deleteAccount(u.id);
  expect(await db.user.count({ where: { id: u.id } })).toBe(0);
  expect(await db.libraryEntry.count({ where: { userId: u.id } })).toBe(0);
  expect(await db.storeSync.count({ where: { userId: u.id } })).toBe(0);
  expect(await db.user.count({ where: { id: other.id } })).toBe(1);
});
