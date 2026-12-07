import { NextRequest } from 'next/server';
import { GET as callback } from '@/app/api/auth/discord/callback/route';
import { DISCORD_STATE_COOKIE } from '@/lib/discord';

const user = { id: 'u1' };
vi.mock('@/lib/session', () => ({ currentUser: async () => user }));
const link = vi.fn(async () => 'ok' as const);
const profile = vi.fn(async () => ({ id: '80351110224678912', username: 'nelly', avatarUrl: null }));
vi.mock('@/lib/discord', async (orig) => ({
  ...(await orig<typeof import('@/lib/discord')>()),
  discordCredsFromEnv: () => ({ clientId: 'c', clientSecret: 's' }),
  fetchDiscordProfile: (...a: unknown[]) => profile(...(a as [])),
  linkDiscord: (...a: unknown[]) => link(...(a as [])),
}));

const req = (qs: string, cookie?: string) =>
  new NextRequest(`http://localhost:3000/api/auth/discord/callback?${qs}`, { headers: cookie ? { cookie: `${DISCORD_STATE_COOKIE}=${cookie}` } : {} });

beforeEach(() => {
  link.mockClear();
  profile.mockClear();
});

test('state diferente do cookie não liga nada', async () => {
  const res = await callback(req('code=abc&state=outro', 'meu-state'));
  expect(res.headers.get('location')).toBe('http://localhost:3000/biblioteca?discord=erro');
  expect(profile).not.toHaveBeenCalled();
});

test('sem cookie de state não liga nada', async () => {
  await callback(req('code=abc&state=meu-state'));
  expect(profile).not.toHaveBeenCalled();
});

test('state certo liga a conta e apaga o cookie', async () => {
  const res = await callback(req('code=abc&state=meu-state', 'meu-state'));
  expect(res.headers.get('location')).toBe('http://localhost:3000/biblioteca?discord=ok');
  expect(link).toHaveBeenCalledWith('u1', expect.objectContaining({ username: 'nelly' }));
  expect(res.headers.get('set-cookie')).toContain(`${DISCORD_STATE_COOKIE}=;`);
});
