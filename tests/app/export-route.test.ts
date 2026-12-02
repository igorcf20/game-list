import { db } from '@/lib/db';
import { syncStoreLibrary } from '@/lib/sync/store-sync';
import { makeUser, resetDb } from '../helpers/db';

let userId: string | null = null;
vi.mock('@/lib/session', () => ({ currentUser: async () => (userId ? { id: userId } : null) }));
vi.mock('@/i18n/server', () => ({ getLocale: async () => 'en' }));

beforeEach(resetDb);
afterAll(() => db.$disconnect());

test('sem login: 401', async () => {
  userId = null;
  const { GET } = await import('@/app/api/export/route');
  expect((await GET()).status).toBe(401);
});

test('baixa só os jogos do próprio usuário', async () => {
  const a = await makeUser('1');
  const b = await makeUser('2');
  await syncStoreLibrary(a.id, 'STEAM', { status: 'OK', games: [{ id: '620', title: 'Portal 2', coverUrl: null }] });
  await syncStoreLibrary(b.id, 'STEAM', { status: 'OK', games: [{ id: '730', title: 'Outro', coverUrl: null }] });
  userId = a.id;
  const { GET } = await import('@/app/api/export/route');
  const res = await GET();
  expect(res.headers.get('content-type')).toBe('text/csv; charset=utf-8');
  expect(res.headers.get('content-disposition')).toMatch(/attachment; filename="my-library-\d{4}-\d{2}-\d{2}\.csv"/);
  const body = await res.text();
  expect(body).toContain('Portal 2,Steam');
  expect(body).not.toContain('Outro');
});
