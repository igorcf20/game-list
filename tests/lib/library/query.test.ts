import type { Game, PlayStatus, Store } from '@prisma/client';
import { countByStatus, countByStore, filterGames, genreCounts, parseSort, sortGames, unifyEntries, type EntryWithGame } from '@/lib/library/query';
import { normalizeTitle } from '@/lib/titles';

let n = 0;
function entry(
  store: Store,
  title: string,
  coverUrl: string | null = null,
  extra: { game?: Game; groupKey?: string; status?: PlayStatus; score?: number; minutes?: number } = {},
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
    playtimeMinutes: extra.minutes ?? null,
    playtimeRecent: null,
    addedAt: new Date(0),
    igdbId: extra.game?.id ?? null,
    game: extra.game ?? null,
    groupKey: extra.groupKey ?? null,
    playStatus: extra.status ?? null,
    userScore: extra.score ?? null,
    scoredAt: extra.score ? new Date(0) : null,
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
  userRating: null, userRatingCount: null, releaseDate: null, genres: [], storeLinks: null, similarIds: [],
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

describe('ordenar e filtrar', () => {
  const withGame = (store: Store, title: string, extra: Partial<Game>, addedAt = 0, steamId?: string) => ({
    ...entry(store, title, null, { game: { ...game(Math.floor(Math.random() * 1e9), title), ...extra } }),
    addedAt: new Date(addedAt),
    ...(steamId && { storeGameId: steamId }),
  });
  const lib = () =>
    unifyEntries(
      [
        withGame('STEAM', 'Alfa', { criticRating: 70, releaseDate: new Date('2010-01-01'), genres: ['Indie'] }, 3, '1'),
        withGame('STEAM', 'Bravo', { criticRating: 95, releaseDate: new Date('2020-01-01'), genres: ['Shooter', 'Indie'] }, 1, '2'),
        withGame('GOG', 'Charlie', { genres: ['Shooter'] }, 2),
        withGame('STEAM', 'Delta', { criticRating: 95 }, 0, '4'),
        entry('GOG', 'Alfa'),
      ],
      new Map([
        ['1', { positive: 95, total: 100 }],
        ['2', { positive: 950, total: 1000 }],
        ['4', { positive: 50, total: 100 }],
      ]),
    );

  test('nome é o padrão e valor desconhecido vira nome', () => {
    expect(parseSort(undefined)).toBe('nome');
    expect(parseSort('x')).toBe('nome');
    expect(parseSort('steam')).toBe('steam');
  });

  test('crítica: maior primeiro, empate por nome, sem nota no fim', () => {
    expect(sortGames(lib(), 'critica').map((g) => g.title)).toEqual(['Bravo', 'Delta', 'Alfa', 'Charlie']);
  });

  test('Steam: mesmo %, mais avaliações na frente', () => {
    expect(sortGames(lib(), 'steam').map((g) => g.title)).toEqual(['Bravo', 'Alfa', 'Delta', 'Charlie']);
  });

  test('ano e recentes', () => {
    expect(sortGames(lib(), 'ano').map((g) => g.title)).toEqual(['Bravo', 'Alfa', 'Charlie', 'Delta']);
    expect(sortGames(lib(), 'recentes').map((g) => g.title)[0]).toBe('Alfa');
  });

  test('não altera a lista original', () => {
    const l = lib();
    const before = l.map((g) => g.key);
    sortGames(l, 'critica');
    expect(l.map((g) => g.key)).toEqual(before);
  });

  test('filtra por gênero e por mais de uma loja', () => {
    expect(filterGames(lib(), { genre: 'Shooter' }).map((g) => g.title).sort()).toEqual(['Bravo', 'Charlie']);
    expect(filterGames(lib(), { multiStore: true }).map((g) => g.title)).toEqual(['Alfa']);
  });

  test('gêneros mais comuns primeiro', () => {
    expect(genreCounts(lib())).toEqual([
      { genre: 'Indie', count: 2 },
      { genre: 'Shooter', count: 2 },
    ]);
  });
});

test('status do card: vale o mais forte entre as lojas, e filtra por status', () => {
  const games = unifyEntries([
    entry('STEAM', 'Hades', null, { status: 'WANT' }),
    entry('EPIC', 'Hades', null, { status: 'FINISHED' }),
    entry('STEAM', 'Celeste'),
    entry('GOG', 'Inside', null, { status: 'ABANDONED' }),
  ]);
  expect(games.find((g) => g.title === 'Hades')?.status).toBe('FINISHED');
  expect(filterGames(games, { status: 'FINISHED' }).map((g) => g.title)).toEqual(['Hades']);
  expect(filterGames(games, { status: 'NONE' }).map((g) => g.title)).toEqual(['Celeste']);
  expect(countByStatus(games)).toEqual({ WANT: 0, PLAYING: 0, FINISHED: 1, ABANDONED: 1, NONE: 1 });
});
