import { db } from '@/lib/db';
import { IgdbClient } from '@/lib/igdb/client';
import { fetchMissingSimilar, matchPendingGames, pickByName, refreshStaleGames, type IgdbGame } from '@/lib/igdb/match';
import { syncStoreLibrary } from '@/lib/sync/store-sync';
import { makeUser, resetDb } from '../../helpers/db';

beforeEach(resetDb);
afterAll(() => db.$disconnect());

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** IGDB falsa: external_games por uid, games por id, busca por nome. */
function fakeIgdb(data: {
  external?: Record<string, number>; // "1:570" -> game id
  games?: IgdbGame[];
  fail?: boolean;
}) {
  const bodies: { endpoint: string; body: string }[] = [];
  const fn = (async (url: string, init?: RequestInit) => {
    if (url.startsWith('https://id.twitch.tv')) return json({ access_token: 't', expires_in: 3600 });
    const endpoint = url.split('/v4/')[1];
    const body = String(init?.body);
    bodies.push({ endpoint, body });
    if (data.fail) return json({}, 500);
    if (endpoint === 'external_games') {
      const source = body.match(/external_game_source = (\d+)/)![1];
      const uids = [...body.matchAll(/"(\d+)"/g)].map((m) => m[1]);
      return json(uids.flatMap((uid) => (data.external?.[`${source}:${uid}`] ? [{ game: data.external[`${source}:${uid}`], uid }] : [])));
    }
    if (endpoint === 'games') {
      const ids = body.match(/id = \(([^)]*)\)/)![1].split(',').map(Number);
      return json((data.games ?? []).filter((g) => ids.includes(g.id)));
    }
    if (endpoint === 'multiquery') {
      return json(
        [...body.matchAll(/query games "(q\d+)" \{ search "((?:[^"\\]|\\.)*)"/g)].map(([, name, term]) => ({
          name,
          result: (data.games ?? []).filter((g) => g.name.toLowerCase().includes(term.toLowerCase().split(' ')[0])),
        })),
      );
    }
    return json({}, 404);
  }) as unknown as typeof fetch;
  return { client: new IgdbClient({ clientId: 'c', clientSecret: 's' }, fn, () => 0, async () => {}), bodies };
}

const ok = (...games: [string, string][]) => ({ status: 'OK' as const, games: games.map(([id, title]) => ({ id, title, coverUrl: null })) });
const entries = (userId: string) =>
  db.libraryEntry.findMany({ where: { userId }, orderBy: [{ store: 'asc' }, { storeGameId: 'asc' }], select: { store: true, storeGameId: true, igdbId: true } });

const HADES: IgdbGame = { id: 113112, name: 'Hades', slug: 'hades--1', cover: { image_id: 'co39vc' } };
const DOOM_93: IgdbGame = { id: 673, name: 'Doom' };
const DOOM_16: IgdbGame = { id: 7351, name: 'DOOM' };
const DOOM_ETERNAL: IgdbGame = { id: 103298, name: 'Doom Eternal' };

describe('pickByName', () => {
  test('aceita nome normalizado idêntico', () => {
    expect(pickByName('HADES™', [DOOM_ETERNAL, HADES])).toBe(HADES);
  });
  test('nome parecido não junta', () => {
    expect(pickByName('Doom', [DOOM_ETERNAL])).toBeNull();
  });
  test('empate não junta', () => {
    expect(pickByName('Doom', [DOOM_93, DOOM_16])).toBeNull();
  });
});

test('Steam e GOG casam pelo id da loja; Epic pelo nome', async () => {
  const u = await makeUser();
  await syncStoreLibrary(u.id, 'STEAM', ok(['1145360', 'Hades']));
  await syncStoreLibrary(u.id, 'GOG', ok(['1207666893', 'Hades (GOG)']));
  await syncStoreLibrary(u.id, 'EPIC', ok(['ns:offer', 'Hades']));
  const { client } = fakeIgdb({ external: { '1:1145360': HADES.id, '5:1207666893': HADES.id }, games: [HADES, DOOM_ETERNAL] });

  expect(await matchPendingGames(client)).toEqual({ checked: 3, matched: 3 });
  expect((await entries(u.id)).map((e) => e.igdbId)).toEqual([HADES.id, HADES.id, HADES.id]);
  expect(await db.game.findUnique({ where: { id: HADES.id } })).toMatchObject({
    name: 'Hades',
    coverUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_big_2x/co39vc.jpg',
  });
});

test('sem par grava "não achado" e não procura de novo antes de 30 dias', async () => {
  const u = await makeUser();
  await syncStoreLibrary(u.id, 'EPIC', ok(['ns:x', 'Jogo Obscuro']));
  const { client, bodies } = fakeIgdb({ games: [] });
  const now = new Date('2026-12-01T00:00:00Z');
  expect(await matchPendingGames(client, { now })).toEqual({ checked: 1, matched: 0 });
  expect(await db.storeGameMatch.findMany()).toMatchObject([{ store: 'EPIC', storeGameId: 'ns:x', igdbId: null }]);

  bodies.length = 0;
  expect(await matchPendingGames(client, { now: new Date('2026-12-20T00:00:00Z') })).toEqual({ checked: 0, matched: 0 });
  expect(bodies).toHaveLength(0);
  expect((await matchPendingGames(client, { now: new Date('2027-01-05T00:00:00Z') })).checked).toBe(1);
});

test('falha da IGDB não grava nada nem apaga vínculo existente', async () => {
  const u = await makeUser();
  await syncStoreLibrary(u.id, 'STEAM', ok(['1145360', 'Hades']));
  await matchPendingGames(fakeIgdb({ external: { '1:1145360': HADES.id }, games: [HADES] }).client);
  await syncStoreLibrary(u.id, 'EPIC', ok(['ns:offer', 'Hades']));

  await expect(matchPendingGames(fakeIgdb({ fail: true }).client)).rejects.toThrow();
  expect(await db.storeGameMatch.count()).toBe(1);
  expect((await entries(u.id)).map((e) => e.igdbId)).toEqual([HADES.id, null]);
});

test('cache é compartilhado: segundo usuário recebe o vínculo na própria sincronização', async () => {
  const a = await makeUser('1');
  await syncStoreLibrary(a.id, 'STEAM', ok(['1145360', 'Hades']));
  await matchPendingGames(fakeIgdb({ external: { '1:1145360': HADES.id }, games: [HADES] }).client);

  const b = await makeUser('2');
  await syncStoreLibrary(b.id, 'STEAM', ok(['1145360', 'Hades']));
  expect((await entries(b.id))[0].igdbId).toBe(HADES.id);
});

test('busca pelo nome vai em lotes de 10 e respeita o limite por rodada', async () => {
  const u = await makeUser();
  await syncStoreLibrary(u.id, 'EPIC', ok(...Array.from({ length: 25 }, (_, i): [string, string] => [`ns:${i}`, `Game ${i}`])));
  const { client, bodies } = fakeIgdb({ games: [] });
  expect((await matchPendingGames(client, { limit: 20 })).checked).toBe(20);
  expect(bodies.filter((b) => b.endpoint === 'multiquery')).toHaveLength(2);
  expect((await matchPendingGames(client, { limit: 20 })).checked).toBe(5);
});

test('para no prazo sem gravar o que não foi procurado', async () => {
  const u = await makeUser();
  await syncStoreLibrary(u.id, 'EPIC', ok(...Array.from({ length: 15 }, (_, i): [string, string] => [`ns:${i}`, `Game ${i}`])));
  let t = 0;
  const { client } = fakeIgdb({ games: [] });
  const res = await matchPendingGames(client, { deadline: 1, clock: () => t++ });
  expect(res.checked).toBe(10);
  expect(await db.storeGameMatch.count()).toBe(10);
});

describe('detalhes do jogo', () => {
  const RICH: IgdbGame = {
    ...HADES,
    aggregated_rating: 93.4,
    aggregated_rating_count: 41,
    rating: 91.2,
    rating_count: 2300,
    first_release_date: 1600300800,
    genres: [{ name: 'Role-playing (RPG)' }, { name: 'Indie' }],
    websites: [
      { url: 'https://store.steampowered.com/app/1145360/Hades/' },
      { url: 'https://www.gog.com/en/game/hades' },
      { url: 'https://store.epicgames.com/p/hades' },
      { url: 'https://twitter.com/supergiantgames' },
      { url: 'http://www.gog.com/game/inseguro' },
    ],
  };

  test('grava notas, data, gêneros e links das lojas', async () => {
    const u = await makeUser();
    await syncStoreLibrary(u.id, 'STEAM', ok(['1145360', 'Hades']));
    await matchPendingGames(fakeIgdb({ external: { '1:1145360': HADES.id }, games: [RICH] }).client);
    expect(await db.game.findUnique({ where: { id: HADES.id } })).toMatchObject({
      criticRating: 93.4,
      criticRatingCount: 41,
      userRating: 91.2,
      userRatingCount: 2300,
      releaseDate: new Date('2020-09-17T00:00:00Z'),
      genres: ['Role-playing (RPG)', 'Indie'],
      storeLinks: {
        STEAM: 'https://store.steampowered.com/app/1145360/Hades/',
        GOG: 'https://www.gog.com/en/game/hades',
        EPIC: 'https://store.epicgames.com/p/hades',
      },
    });
  });

  test('valores estranhos da IGDB viram vazio', async () => {
    const u = await makeUser();
    await syncStoreLibrary(u.id, 'STEAM', ok(['1145360', 'Hades']));
    const weird = { ...HADES, aggregated_rating: 900, rating: -3, first_release_date: 'x' } as unknown as IgdbGame;
    await matchPendingGames(fakeIgdb({ external: { '1:1145360': HADES.id }, games: [weird] }).client);
    expect(await db.game.findUnique({ where: { id: HADES.id } })).toMatchObject({ criticRating: null, userRating: null, releaseDate: null });
  });

  test('atualiza só jogos com mais de 14 dias', async () => {
    const u = await makeUser();
    await syncStoreLibrary(u.id, 'STEAM', ok(['1145360', 'Hades']));
    const t0 = new Date('2026-11-01T00:00:00Z');
    await matchPendingGames(fakeIgdb({ external: { '1:1145360': HADES.id }, games: [HADES] }).client, { now: t0 });

    const { client, bodies } = fakeIgdb({ games: [RICH] });
    expect(await refreshStaleGames(client, { now: new Date('2026-11-10T00:00:00Z') })).toEqual({ refreshed: 0 });
    expect(bodies).toHaveLength(0);
    expect(await refreshStaleGames(client, { now: new Date('2026-11-20T00:00:00Z') })).toEqual({ refreshed: 1 });
    expect((await db.game.findUnique({ where: { id: HADES.id } }))?.criticRating).toBe(93.4);
  });
});

test('traz para o cache os jogos parecidos dos jogos das bibliotecas, uma vez', async () => {
  const u = await makeUser();
  await syncStoreLibrary(u.id, 'STEAM', ok(['1145360', 'Hades']));
  const withSimilar = { ...HADES, similar_games: [DOOM_ETERNAL.id, DOOM_93.id, -1] };
  await matchPendingGames(fakeIgdb({ external: { '1:1145360': HADES.id }, games: [withSimilar] }).client);
  expect((await db.game.findUnique({ where: { id: HADES.id } }))?.similarIds).toEqual([DOOM_ETERNAL.id, DOOM_93.id]);

  const { client, bodies } = fakeIgdb({ games: [DOOM_ETERNAL, DOOM_93] });
  expect(await fetchMissingSimilar(client)).toEqual({ fetched: 2 });
  expect(await db.game.count()).toBe(3);
  bodies.length = 0;
  expect(await fetchMissingSimilar(client)).toEqual({ fetched: 0 });
  expect(bodies).toHaveLength(0);
});
