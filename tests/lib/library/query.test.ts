import type { LibraryEntry, Store } from '@prisma/client';
import { countByStore, filterGames, unifyEntries } from '@/lib/library/query';
import { normalizeTitle } from '@/lib/titles';

let n = 0;
function entry(store: Store, title: string, coverUrl: string | null = null): LibraryEntry {
  n += 1;
  return {
    id: `e${n}`,
    userId: 'u',
    store,
    storeGameId: `g${n}`,
    title,
    normalizedTitle: normalizeTitle(title),
    coverUrl,
    addedAt: new Date(0),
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
