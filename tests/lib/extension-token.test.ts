import { createHash } from 'node:crypto';
import { db } from '@/lib/db';
import { createExtensionToken, revokeExtensionTokens, userIdForToken } from '@/lib/extension-token';
import { makeUser, resetDb } from '../helpers/db';

beforeEach(resetDb);
afterAll(() => db.$disconnect());

test('token criado identifica o usuário e marca o uso', async () => {
  const u = await makeUser();
  const token = await createExtensionToken(u.id);
  expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(await userIdForToken(token)).toBe(u.id);
  expect((await db.extensionToken.findFirstOrThrow()).lastUsedAt).not.toBeNull();
});

test('só o hash fica no banco', async () => {
  const u = await makeUser();
  const token = await createExtensionToken(u.id);
  const row = await db.extensionToken.findFirstOrThrow();
  expect(row.tokenHash).toBe(createHash('sha256').update(token).digest('hex'));
  expect(JSON.stringify(row)).not.toContain(token);
});

test('token errado, vazio ou ausente não identifica ninguém', async () => {
  const u = await makeUser();
  await createExtensionToken(u.id);
  expect(await userIdForToken('errado')).toBeNull();
  expect(await userIdForToken('')).toBeNull();
  expect(await userIdForToken(null)).toBeNull();
});

test('token de conta apagada deixa de valer', async () => {
  const u = await makeUser();
  const token = await createExtensionToken(u.id);
  await db.user.delete({ where: { id: u.id } });
  expect(await userIdForToken(token)).toBeNull();
});

test('guarda só os 3 tokens mais recentes por usuário', async () => {
  const u = await makeUser();
  const tokens = [];
  for (let i = 0; i < 5; i++) tokens.push(await createExtensionToken(u.id));
  expect(await db.extensionToken.count({ where: { userId: u.id } })).toBe(3);
  expect(await userIdForToken(tokens[0])).toBeNull();
  expect(await userIdForToken(tokens[4])).toBe(u.id);
});

test('desconectar revoga todos os tokens do usuário', async () => {
  const u = await makeUser();
  const token = await createExtensionToken(u.id);
  await revokeExtensionTokens(u.id);
  expect(await userIdForToken(token)).toBeNull();
});
