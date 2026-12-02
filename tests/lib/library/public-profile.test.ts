import { db } from '@/lib/db';
import { disablePublicProfile, enablePublicProfile, isSlug, newSlug, publicProfileUser } from '@/lib/library/public-profile';
import { makeUser, resetDb } from '../../helpers/db';

beforeEach(resetDb);
afterAll(() => db.$disconnect());

test('código tem 10 letras sem caracteres ambíguos', () => {
  const s = newSlug();
  expect(isSlug(s)).toBe(true);
  expect(s).not.toMatch(/[0o1l]/);
  expect(isSlug('../admin')).toBe(false);
});

test('ligar mantém o mesmo link; desligar e ligar de novo troca o link', async () => {
  const u = await makeUser();
  const first = await enablePublicProfile(u.id);
  expect(await enablePublicProfile(u.id)).toBe(first);
  expect((await publicProfileUser(first))?.id).toBe(u.id);

  await disablePublicProfile(u.id);
  expect(await publicProfileUser(first)).toBeNull();
  const second = await enablePublicProfile(u.id);
  expect(second).not.toBe(first);
});

test('código inválido nem chega ao banco', async () => {
  expect(await publicProfileUser('')).toBeNull();
  expect(await publicProfileUser('x'.repeat(500))).toBeNull();
});
