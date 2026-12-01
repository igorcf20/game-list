import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { createExtensionToken } from '@/lib/extension-token';
import { POST } from '@/app/api/import/[store]/route';
import { makeUser, resetDb } from '../helpers/db';

beforeEach(resetDb);
afterAll(() => db.$disconnect());

const call = (store: string, body: unknown, token?: string) =>
  POST(
    new NextRequest(`http://localhost/api/import/${store}`, {
      method: 'POST',
      headers: token ? { authorization: `Bearer ${token}` } : {},
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ store }) },
  );

const okBody = { status: 'OK', games: [{ id: '1', title: 'Hades', coverUrl: null }] };

test('sem token ou com token errado: 401 e nada gravado', async () => {
  await makeUser();
  expect((await call('gog', okBody)).status).toBe(401);
  expect((await call('gog', okBody, 'errado')).status).toBe(401);
  expect(await db.libraryEntry.count()).toBe(0);
});

test('corpo malformado: 400 e nada gravado', async () => {
  const u = await makeUser();
  const token = await createExtensionToken(u.id);
  expect((await call('gog', '{nao é json', token)).status).toBe(400);
  expect((await call('steam', okBody, token)).status).toBe(400);
  expect(await db.libraryEntry.count()).toBe(0);
});

test('importação válida grava na loja certa', async () => {
  const u = await makeUser();
  const token = await createExtensionToken(u.id);
  const res = await call('epic', okBody, token);
  expect(await res.json()).toEqual({ status: 'OK', gameCount: 1 });
  expect(await db.libraryEntry.findFirstOrThrow()).toMatchObject({ userId: u.id, store: 'EPIC', title: 'Hades' });
});

test('corpo acima de 10 MB: 413 e nada gravado', async () => {
  const u = await makeUser();
  const token = await createExtensionToken(u.id);
  const res = await call('gog', 'x'.repeat(10 * 1024 * 1024 + 1), token);
  expect(res.status).toBe(413);
  expect(await db.libraryEntry.count()).toBe(0);
});
