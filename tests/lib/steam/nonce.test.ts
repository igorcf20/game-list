import { db } from '@/lib/db';
import { consumeNonce } from '@/lib/steam/nonce';
import { resetDb } from '../../helpers/db';

beforeEach(resetDb);
afterAll(() => db.$disconnect());

test('o mesmo nonce só vale uma vez', async () => {
  expect(await consumeNonce('2026-11-30T00:00:00Zabc')).toBe(true);
  expect(await consumeNonce('2026-11-30T00:00:00Zabc')).toBe(false);
  expect(await consumeNonce('2026-11-30T00:00:00Zdef')).toBe(true);
});
