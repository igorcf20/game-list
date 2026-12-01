import { IgdbClient, apicalypseString, igdbCoverUrl } from '@/lib/igdb/client';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

function fakeFetch(handler: (url: string, init?: RequestInit) => Response) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fn = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return handler(url, init);
  }) as unknown as typeof fetch;
  return { fn, calls };
}

const creds = { clientId: 'cid', clientSecret: 'sec' };
const noSleep = async () => {};

test('pega token da Twitch uma vez e manda Client-ID e Bearer', async () => {
  const { fn, calls } = fakeFetch((url) =>
    url.startsWith('https://id.twitch.tv') ? json({ access_token: 'tok', expires_in: 3600 }) : json([{ id: 1 }]),
  );
  const c = new IgdbClient(creds, fn, () => 0, noSleep);
  await c.query('games', 'fields id;');
  await c.query('games', 'fields id;');
  expect(calls.filter((x) => x.url.startsWith('https://id.twitch.tv'))).toHaveLength(1);
  const api = calls.find((x) => x.url === 'https://api.igdb.com/v4/games')!;
  expect(api.init?.headers).toMatchObject({ 'Client-ID': 'cid', Authorization: 'Bearer tok' });
  expect(api.init?.body).toBe('fields id;');
});

test('401 renova o token uma vez', async () => {
  let n = 0;
  const { fn } = fakeFetch((url) => {
    if (url.startsWith('https://id.twitch.tv')) return json({ access_token: `tok${++n}`, expires_in: 3600 });
    return n === 1 ? json({}, 401) : json([]);
  });
  await expect(new IgdbClient(creds, fn, () => 0, noSleep).query('games', '')).resolves.toEqual([]);
  expect(n).toBe(2);
});

test('erro da API vira exceção', async () => {
  const { fn } = fakeFetch((url) => (url.startsWith('https://id.twitch.tv') ? json({ access_token: 't' }) : json({}, 429)));
  await expect(new IgdbClient(creds, fn, () => 0, noSleep).query('games', '')).rejects.toThrow('igdb games 429');
});

test('respeita 4 pedidos por segundo', async () => {
  let t = 0;
  const waits: number[] = [];
  const { fn } = fakeFetch((url) => (url.startsWith('https://id.twitch.tv') ? json({ access_token: 't' }) : json([])));
  const c = new IgdbClient(creds, fn, () => t, async (ms) => {
    waits.push(ms);
    t += ms;
  });
  await c.query('games', '');
  await c.query('games', '');
  expect(waits).toEqual([260]);
});

test('escapa aspas e barras na consulta', () => {
  expect(apicalypseString('Say "hi" \\o/')).toBe('"Say \\"hi\\" \\\\o/"');
});

test('capa só com image_id válido', () => {
  expect(igdbCoverUrl('co1wyy')).toBe('https://images.igdb.com/igdb/image/upload/t_cover_big_2x/co1wyy.jpg');
  expect(igdbCoverUrl('../x')).toBeNull();
  expect(igdbCoverUrl(undefined)).toBeNull();
});
