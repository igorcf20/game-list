import type { Game, Store } from '@prisma/client';
import type { EntryWithGame } from '@/lib/library/query';
import { buildRanking, ratingWeight, scoresOf } from '@/lib/ranking/community';
import { normalizeTitle } from '@/lib/titles';

let n = 0;
const game = (id: number, name: string): Game => ({
  id, name, slug: null, coverUrl: null, criticRating: 90, criticRatingCount: 10, userRating: null, userRatingCount: null,
  releaseDate: null, genres: ['RPG'], storeLinks: null, similarIds: [], updatedAt: new Date(0),
});
function e(userId: string, store: Store, title: string, score: number | null, minutes: number | null = null, g: Game | null = null): EntryWithGame {
  n += 1;
  return {
    id: `e${n}`, userId, store, storeGameId: `s${n}`, title, normalizedTitle: normalizeTitle(title), coverUrl: null, storeUrl: null,
    playtimeMinutes: minutes, playtimeRecent: null, addedAt: new Date(0), igdbId: g?.id ?? null, game: g, groupKey: null,
    playStatus: null, userScore: score, scoredAt: score ? new Date(0) : null,
  };
}

test('peso pelas horas: sem dado 1, menos de 1 h metade, 50 h ou mais 2', () => {
  expect(ratingWeight(null)).toBe(1);
  expect(ratingWeight(30)).toBe(0.5);
  expect(ratingWeight(60)).toBeCloseTo(1.02);
  expect(ratingWeight(25 * 60)).toBe(1.5);
  expect(ratingWeight(500 * 60)).toBe(2);
});

test('uma nota por pessoa por jogo, mesmo com o jogo em duas lojas', () => {
  const hades = game(1, 'Hades');
  const r = buildRanking([e('a', 'STEAM', 'Hades', 9, 600, hades), e('a', 'EPIC', 'Hades', 9, null, hades), e('b', 'GOG', 'Hades', 7)]);
  expect(r).toHaveLength(1);
  expect(r[0].count).toBe(2);
  expect(r[0].average).toBe(8);
});

test('com menos de 3 avaliações o jogo fica fora das posições', () => {
  const many = Array.from({ length: 12 }, (_, i) => e(`u${i}`, 'STEAM', 'Celeste', 9, 20 * 60));
  const r = buildRanking([...many, e('x', 'STEAM', 'Jogo Obscuro', 10, 120), e('y', 'STEAM', 'Outro', 5, 120)]);
  expect(r.map((g) => [g.title, g.ranked])).toEqual([['Celeste', true], ['Jogo Obscuro', false], ['Outro', false]]);
});

test('poucas notas ficam perto da média do site', () => {
  const avg = (title: string, scores: number[]) => scores.map((s, i) => e(`${title}${i}`, 'STEAM', title, s, 20 * 60));
  const r = buildRanking([...avg('Muitos', Array(20).fill(9)), ...avg('Três dez', [10, 10, 10]), ...avg('Base', Array(20).fill(5))]);
  // Três notas 10 não passam vinte notas 9.
  expect(r.map((g) => g.title)).toEqual(['Muitos', 'Três dez', 'Base']);
});

test('quem jogou mais pesa mais', () => {
  // Mesmo jogo: um 10 de quem jogou 100 h e um 4 de quem jogou 10 min.
  const r = buildRanking([e('a', 'STEAM', 'Hades', 10, 6000), e('b', 'STEAM', 'Hades', 4, 10)]);
  expect(r[0].average).toBe(7);
  // Sozinho o jogo fica na média do site, que já puxa para o 10 de mais peso.
  expect(r[0].score).toBeGreaterThan(7.5);
});

test('sem notas, ranking vazio', () => {
  expect(buildRanking([e('a', 'STEAM', 'Hades', null)])).toEqual([]);
});

test('jogo sem IGDB de uma pessoa conta junto com o mesmo jogo casado de outra', () => {
  const hades = game(1, 'Hades');
  const scored = [e('a', 'STEAM', 'Hades', 9, 600, hades), e('b', 'GOG', 'HADES', 7)];
  expect(buildRanking(scored).map((g) => [g.key, g.count])).toEqual([['igdb:1', 2]]);
  expect(scoresOf(scored, 'b')).toEqual(new Map([['igdb:1', 7]]));
});

test('mediana de horas: só de quem liberou as horas, e só com 3 ou mais pessoas', () => {
  const rate = (u: string, h: number) => e(u, 'STEAM', 'Hades', 8, h * 60, game(1, 'Hades'));
  const scored = [rate('a', 10), rate('b', 20), rate('c', 30), rate('escondido', 500)];
  // Sem ninguém liberando, nada de horas na tela.
  expect(buildRanking(scored)[0].medianHours).toBeNull();
  // Duas pessoas liberando ainda não bastam: a mediana revelaria as horas de uma delas.
  expect(buildRanking(scored, (id) => id === 'a' || id === 'b')[0].medianHours).toBeNull();
  // Três pessoas: mediana delas; quem esconde as horas não entra.
  expect(buildRanking(scored, (id) => id !== 'escondido')[0].medianHours).toBe(20);
});
