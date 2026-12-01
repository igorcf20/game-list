import { POST as logout } from '@/app/api/auth/logout/route';
import { DELETE as deleteAccount } from '@/app/api/account/route';
import { POST as syncSteam } from '@/app/api/sync/steam/route';

vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }) }));

const from = (origin: string, method = 'POST') => new Request('http://localhost:3000/x', { method, headers: { origin } });

test('outro site não consegue sair, apagar conta nem sincronizar pelo usuário', async () => {
  expect((await logout(from('https://malicioso.example'))).status).toBe(403);
  expect((await deleteAccount(from('https://malicioso.example', 'DELETE'))).status).toBe(403);
  expect((await syncSteam(from('https://malicioso.example'))).status).toBe(403);
});

test('o próprio site consegue sair', async () => {
  const res = await logout(from('http://localhost:3000'));
  expect(res.status).toBe(303);
});
