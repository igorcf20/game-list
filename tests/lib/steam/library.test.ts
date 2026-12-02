import { fetchSteamOwnedGames } from '@/lib/steam/library';

const ok = (body: unknown) => vi.fn().mockResolvedValue(Response.json(body));

test('lista jogos com capa', async () => {
  const body = { response: { game_count: 1, games: [{ appid: 620, name: 'Portal 2', playtime_forever: 1234, playtime_2weeks: 60 }] } };
  const r = await fetchSteamOwnedGames('76561197960435530', 'KEY', ok(body));
  expect(r).toEqual({
    status: 'OK',
    games: [
      {
        appId: 620,
        title: 'Portal 2',
        coverUrl: 'https://cdn.cloudflare.steamstatic.com/steam/apps/620/library_600x900.jpg',
        playtimeMinutes: 1234,
        playtimeRecent: 60,
      },
    ],
  });
});

test('perfil privado vira PRIVATE', async () => {
  expect(await fetchSteamOwnedGames('765', 'KEY', ok({ response: {} }))).toEqual({ status: 'PRIVATE' });
});

test('conta sem jogos e pública vira OK vazio', async () => {
  expect(await fetchSteamOwnedGames('765', 'KEY', ok({ response: { game_count: 0 } }))).toEqual({
    status: 'OK',
    games: [],
  });
});

test('HTTP 429 ou 500 vira ERROR com o código', async () => {
  const f429 = vi.fn().mockResolvedValue(new Response('', { status: 429 }));
  expect(await fetchSteamOwnedGames('765', 'KEY', f429)).toEqual({ status: 'ERROR', error: 'HTTP 429' });
  const f500 = vi.fn().mockResolvedValue(new Response('', { status: 500 }));
  expect(await fetchSteamOwnedGames('765', 'KEY', f500)).toEqual({ status: 'ERROR', error: 'HTTP 500' });
});

test('erro de rede vira ERROR', async () => {
  const f = vi.fn().mockRejectedValue(new Error('offline'));
  expect(await fetchSteamOwnedGames('765', 'KEY', f)).toEqual({ status: 'ERROR', error: 'offline' });
});

test('chama a URL com include_appinfo e include_played_free_games', async () => {
  const f = ok({ response: { game_count: 0 } });
  await fetchSteamOwnedGames('765', 'KEY', f);
  const url = new URL(f.mock.calls[0][0]);
  expect(url.origin + url.pathname).toBe('https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/');
  expect(Object.fromEntries(url.searchParams)).toEqual({
    key: 'KEY',
    steamid: '765',
    include_appinfo: '1',
    include_played_free_games: '1',
    format: 'json',
  });
});

test('jogo sem nome usa App <id>', async () => {
  const r = await fetchSteamOwnedGames('765', 'KEY', ok({ response: { game_count: 1, games: [{ appid: 9 }] } }));
  expect(r).toMatchObject({ status: 'OK', games: [{ appId: 9, title: 'App 9' }] });
});

test('a chamada à Steam tem tempo limite', async () => {
  const f = ok({ response: { game_count: 0 } });
  await fetchSteamOwnedGames('765', 'KEY', f);
  expect(f.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
});

test('tempo de jogo ausente ou estranho vira zero', async () => {
  const body = { response: { game_count: 2, games: [{ appid: 1, name: 'A' }, { appid: 2, name: 'B', playtime_forever: -5, playtime_2weeks: 'x' }] } };
  const r = await fetchSteamOwnedGames('765', 'KEY', ok(body));
  expect(r.status === 'OK' && r.games.map((g) => [g.playtimeMinutes, g.playtimeRecent])).toEqual([
    [0, 0],
    [0, 0],
  ]);
});
