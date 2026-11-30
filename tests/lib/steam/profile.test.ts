import { fetchSteamProfile } from '@/lib/steam/profile';

test('lê nome e avatar do GetPlayerSummaries', async () => {
  const fetchFn = vi.fn().mockResolvedValue(
    Response.json({ response: { players: [{ steamid: '1', personaname: 'Igor', avatarfull: 'https://a/b.jpg' }] } }),
  );
  expect(await fetchSteamProfile('1', 'KEY', fetchFn)).toEqual({ displayName: 'Igor', avatarUrl: 'https://a/b.jpg' });
  const url = new URL(fetchFn.mock.calls[0][0]);
  expect(url.pathname).toBe('/ISteamUser/GetPlayerSummaries/v2/');
  expect(url.searchParams.get('steamids')).toBe('1');
  expect(url.searchParams.get('key')).toBe('KEY');
});

test('falha na API não impede o login: usa o SteamID como nome', async () => {
  const fetchFn = vi.fn().mockResolvedValue(new Response('', { status: 500 }));
  expect(await fetchSteamProfile('765', 'KEY', fetchFn)).toEqual({ displayName: '765', avatarUrl: null });
});

test('a chamada de perfil tem tempo limite', async () => {
  const fetchFn = vi.fn().mockResolvedValue(Response.json({ response: { players: [] } }));
  await fetchSteamProfile('1', 'KEY', fetchFn);
  expect(fetchFn.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
});
