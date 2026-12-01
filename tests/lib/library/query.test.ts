import type { Game, Store } from '@prisma/client';
import { countByStore, filterGames, unifyEntries, type EntryWithGame } from '@/lib/library/query';
import { normalizeTitle } from '@/lib/titles';

let n = 0;
function entry(
  store: Store,
  title: string,
  coverUrl: string | null = null,
  extra: { game?: Game; groupKey?: string } = {},
): EntryWithGame {
  n += 1;
  return {
    id: `e${n}`,
    userId: 'u',
    store,
    storeGameId: `g${n}`,
    title,
    normalizedTitle: normalizeTitle(title),
    coverUrl,
    storeUrl: null,
    addedAt: new Date(0),
    igdbId: extra.game?.id ?? null,
    game: extra.game ?? null,
    groupKey: extra.groupKey ?? null,
  };
}

test('mesmo jogo em duas lojas vira um item com dois selos', () => {
  const g = unifyEntries([entry('STEAM', 'DOOM®'), entry('GOG', 'Doom')]);
  expect(g).toHaveLength(1);
  expect([...g[0].stores].sort()).toEqual(['GOG', 'STEAM']);
});

test('capa é a primeira não nula', () => {
  const g = unifyEntries([entry('GOG', 'Hades', null), entry('STEAM', 'Hades', 'https://c/h.jpg')]);
  expect(g[0].coverUrl).toBe('https://c/h.jpg');
});

test('ordena por título', () => {
  expect(unifyEntries([entry('STEAM', 'Zelda'), entry('STEAM', 'Animal')]).map((g) => g.title)).toEqual([
    'Animal',
    'Zelda',
  ]);
});

test('busca ignora caixa e acento', () => {
  expect(filterGames(unifyEntries([entry('STEAM', 'Pokémon Legends')]), { query: 'POKEMON' })).toHaveLength(1);
  expect(filterGames(unifyEntries([entry('STEAM', 'Pokémon Legends')]), { query: 'mario' })).toHaveLength(0);
});

test('filtro por loja', () => {
  const games = unifyEntries([entry('STEAM', 'Portal'), entry('GOG', 'Hades')]);
  expect(filterGames(games, { store: 'STEAM' }).map((g) => g.title)).toEqual(['Portal']);
});

test('lista vazia não quebra', () => {
  expect(unifyEntries([])).toEqual([]);
  expect(filterGames([], { query: 'x', store: 'GOG' })).toEqual([]);
});

test('dois jogos da mesma loja com o mesmo nome não somem', () => {
  const g = unifyEntries([entry('STEAM', 'Prey'), entry('STEAM', 'Prey'), entry('GOG', 'Prey')]);
  expect(g).toHaveLength(2);
  expect(g.flatMap((x) => x.stores).sort()).toEqual(['GOG', 'STEAM', 'STEAM']);
  expect(new Set(g.map((x) => x.key)).size).toBe(2);
});

test('conta jogos por loja', () => {
  const games = unifyEntries([entry('STEAM', 'Doom'), entry('GOG', 'Doom'), entry('EPIC', 'Hades')]);
  expect(countByStore(games)).toEqual({ STEAM: 1, GOG: 1, EPIC: 1, AMAZON: 0 });
});

const game = (id: number, name: string, coverUrl: string | null = null): Game => ({
  id, name, slug: null, coverUrl, updatedAt: new Date(0), criticRating: null, criticRatingCount: null,
  userRating: null, userRatingCount: null, releaseDate: null, genres: [], storeLinks: null,
});

describe('IGDB', () => {
  const witcher = game(1942, 'The Witcher 3: Wild Hunt', 'https://images.igdb.com/w3.jpg');

  test('nomes diferentes do mesmo jogo da IGDB viram um card com nome e capa oficiais', () => {
    const g = unifyEntries([
      entry('STEAM', 'The Witcher® 3: Wild Hunt', 'https://steam/w3.jpg', { game: witcher }),
      entry('GOG', 'Witcher 3 Wild Hunt, The', null, { game: witcher }),
    ]);
    expect(g).toHaveLength(1);
    expect(g[0]).toMatchObject({ key: 'igdb:1942', title: 'The Witcher 3: Wild Hunt', coverUrl: 'https://images.igdb.com/w3.jpg', manual: false });
    expect(g[0].entries.map((e) => e.store)).toEqual(['STEAM', 'GOG']);
  });

  test('mesmo nome, jogos diferentes na IGDB, ficam separados', () => {
    const g = unifyEntries([entry('STEAM', 'Doom', null, { game: game(7351, 'DOOM') }), entry('GOG', 'Doom', null, { game: game(673, 'Doom') })]);
    expect(g).toHaveLength(2);
  });

  test('entrada sem par na IGDB ainda junta pelo nome com um card que casou', () => {
    const g = unifyEntries([entry('EPIC', 'Hades'), entry('STEAM', 'Hades', null, { game: game(1, 'Hades') })]);
    expect(g).toHaveLength(1);
    expect(g[0].stores.sort()).toEqual(['EPIC', 'STEAM']);
  });

  test('busca também acha pelo nome da loja', () => {
    const g = unifyEntries([entry('STEAM', 'GTA V', null, { game: game(1020, 'Grand Theft Auto V') })]);
    expect(filterGames(g, { query: 'gta' })).toHaveLength(1);
  });
});

describe('escolha manual', () => {
  test('juntar vence nomes diferentes e até a mesma loja', () => {
    const g = unifyEntries([
      entry('STEAM', 'Portal', null, { groupKey: 'm:1' }),
      entry('STEAM', 'Portal Demo', null, { groupKey: 'm:1' }),
      entry('GOG', 'Portal'),
    ]);
    expect(g).toHaveLength(2);
    expect(g.find((x) => x.key === 'm:1')).toMatchObject({ manual: true, stores: ['STEAM'] });
    expect(g.find((x) => x.key === 'm:1')!.entries).toHaveLength(2);
  });

  test('separar vence a IGDB e o nome', () => {
    const hades = game(1, 'Hades');
    const g = unifyEntries([
      entry('STEAM', 'Hades', null, { game: hades, groupKey: 's:a' }),
      entry('EPIC', 'Hades', null, { game: hades }),
    ]);
    expect(g).toHaveLength(2);
  });
});

describe('detalhes do card', () => {
  const rich: Game = {
    ...game(113112, 'Hades'),
    criticRating: 93.4,
    criticRatingCount: 41,
    userRating: 90.6,
    userRatingCount: 2300,
    releaseDate: new Date('2020-09-17T00:00:00Z'),
    genres: ['Indie'],
    storeLinks: { EPIC: 'https://store.epicgames.com/p/hades' },
  };

  test('notas arredondadas, ano, gêneros e avaliações da Steam', () => {
    const steamEntry = { ...entry('STEAM', 'Hades', null, { game: rich }), storeGameId: '1145360' };
    const [g] = unifyEntries([steamEntry, entry('EPIC', 'Hades', null, { game: rich })], new Map([['1145360', { positive: 190, total: 200 }]]));
    expect(g.details).toEqual({
      criticRating: 93,
      criticCount: 41,
      userRating: 91,
      userCount: 2300,
      year: 2020,
      genres: ['Indie'],
      steam: { positive: 190, total: 200 },
    });
    expect(g.entries.map((e) => [e.store, e.url, e.direct])).toEqual([
      ['STEAM', 'https://store.steampowered.com/app/1145360/', true],
      ['EPIC', 'https://store.epicgames.com/p/hades', true],
    ]);
  });

  test('sem IGDB e sem Steam: tudo vazio', () => {
    const [g] = unifyEntries([entry('GOG', 'Obscuro')]);
    expect(g.details).toEqual({ criticRating: null, criticCount: null, userRating: null, userCount: null, year: null, genres: [], steam: null });
    expect(g.entries[0].direct).toBe(false);
  });
});
