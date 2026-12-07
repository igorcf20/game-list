import { db } from '@/lib/db';
import { discordAuthUrl, fetchDiscordProfile, linkDiscord, parseDiscordUser } from '@/lib/discord';
import { makeUser, resetDb } from '../helpers/db';

beforeEach(resetDb);
afterAll(() => db.$disconnect());

const creds = { clientId: 'cid', clientSecret: 'secret' };
const ID = '80351110224678912';

test('pede só o escopo identify', () => {
  const url = new URL(discordAuthUrl('cid', 'http://localhost:3000/api/auth/discord/callback', 'st'));
  expect(url.origin).toBe('https://discord.com');
  expect(url.searchParams.get('scope')).toBe('identify');
  expect(url.searchParams.get('state')).toBe('st');
});

test('troca o código, lê o perfil e monta o avatar', async () => {
  const calls: [string, RequestInit | undefined][] = [];
  const fake = (async (url: string, init?: RequestInit) => {
    calls.push([url, init]);
    if (url.endsWith('/oauth2/token')) return Response.json({ access_token: 'tok', token_type: 'Bearer' });
    return Response.json({ id: ID, username: 'nelly', avatar: '8342729096ea3675442027381ff50dfe', email: 'x@y.z' });
  }) as typeof fetch;
  const p = await fetchDiscordProfile('code123', creds, 'http://cb', fake);
  expect(p).toEqual({ id: ID, username: 'nelly', avatarUrl: `https://cdn.discordapp.com/avatars/${ID}/8342729096ea3675442027381ff50dfe.png?size=64` });
  const body = new URLSearchParams(String(calls[0][1]?.body));
  expect(body.get('code')).toBe('code123');
  expect(body.get('redirect_uri')).toBe('http://cb');
  expect((calls[1][1]?.headers as Record<string, string>).Authorization).toBe('Bearer tok');
});

test('Discord recusando o código ou respondendo lixo vira null', async () => {
  expect(await fetchDiscordProfile('x', creds, 'http://cb', (async () => new Response('no', { status: 400 })) as typeof fetch)).toBeNull();
  expect(parseDiscordUser({ id: 'abc', username: 'x' })).toBeNull();
  expect(parseDiscordUser({ id: ID, username: '' })).toBeNull();
  expect(parseDiscordUser({ id: ID, username: 'x', avatar: '../../evil' })?.avatarUrl).toBeNull();
});

test('uma conta do Discord só liga a um perfil', async () => {
  const a = await makeUser('1');
  const b = await makeUser('2');
  const p = { id: ID, username: 'nelly', avatarUrl: null };
  expect(await linkDiscord(a.id, p)).toBe('ok');
  expect(await linkDiscord(a.id, { ...p, username: 'nelly2' })).toBe('ok');
  expect(await linkDiscord(b.id, p)).toBe('taken');
  expect((await db.user.findUniqueOrThrow({ where: { id: a.id } })).discordUsername).toBe('nelly2');
});
