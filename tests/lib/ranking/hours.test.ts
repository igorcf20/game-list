import type { Game, Store } from '@prisma/client';
import { hoursBoard, hoursGames, type HoursEntry, type HoursPlayer } from '@/lib/ranking/hours';
import { normalizeTitle } from '@/lib/titles';

let n = 0;
const player = (id: string, o: Partial<HoursPlayer> = {}): HoursPlayer => ({
  id, displayName: `Jogador ${id}`, avatarUrl: null, publicSlug: `slug${id}`, showHours: true, discordId: null, discordUsername: null, ...o,
});
const game = (id: number, name: string): Game => ({
  id, name, slug: null, coverUrl: null, criticRating: null, criticRatingCount: null, userRating: null, userRatingCount: null,
  releaseDate: null, genres: [], storeLinks: null, similarIds: [], updatedAt: new Date(0),
});
function e(user: HoursPlayer, store: Store, title: string, hours: number | null, g: Game | null = null): HoursEntry {
  n += 1;
  return {
    id: `e${n}`, userId: user.id, user, store, storeGameId: `s${n}`, title, normalizedTitle: normalizeTitle(title), coverUrl: null,
    storeUrl: null, playtimeMinutes: hours === null ? null : hours * 60, playtimeRecent: null, addedAt: new Date(0), igdbId: g?.id ?? null,
    game: g, groupKey: null, playStatus: null, userScore: null, scoredAt: null,
  };
}

const hades = game(1, 'Hades');

test('só entra quem tem perfil público e liberou as horas', () => {
  const entries = [
    e(player('a'), 'STEAM', 'Hades', 120, hades),
    e(player('b', { showHours: false }), 'STEAM', 'Hades', 900, hades),
    e(player('c', { publicSlug: null }), 'STEAM', 'Hades', 800, hades),
    // showHours sozinho não basta: perfil oculto continua fora.
    e(player('d', { publicSlug: null, showHours: true }), 'STEAM', 'Hades', 700, hades),
  ];
  const board = hoursBoard(entries, 'igdb:1')!;
  expect(board.rows.map((r) => r.player.id)).toEqual(['a']);
});

test('ordem por horas; uma linha por pessoa somando as lojas', () => {
  const a = player('a');
  const b = player('b');
  const board = hoursBoard([e(a, 'STEAM', 'Hades', 50, hades), e(a, 'STEAM', 'Hades', 30, hades), e(b, 'STEAM', 'Hades', 70, hades)], 'igdb:1')!;
  // "a" tem duas entradas Steam do mesmo jogo (cards distintos): soma 80 h numa linha só.
  expect(board.rows.map((r) => [r.player.id, r.minutes / 60])).toEqual([['a', 80], ['b', 70]]);
  expect(board.game.players).toBe(2);
  expect(board.game.topMinutes).toBe(80 * 60);
});

test('jogo sem IGDB de uma pessoa entra no mesmo ranking do jogo casado de outra', () => {
  const board = hoursBoard([e(player('a'), 'STEAM', 'Hades', 10, hades), e(player('b'), 'STEAM', 'HADES', 20)], 'igdb:1')!;
  expect(board.rows.map((r) => r.player.id)).toEqual(['b', 'a']);
});

test('sem horas ou zero não entra; lista de jogos pelos mais jogadores', () => {
  const celeste = game(2, 'Celeste');
  const games = hoursGames([
    e(player('a'), 'STEAM', 'Hades', 10, hades),
    e(player('b'), 'STEAM', 'Celeste', 5, celeste),
    e(player('c'), 'STEAM', 'Celeste', 3, celeste),
    e(player('d'), 'GOG', 'Celeste', null, celeste),
    e(player('e'), 'STEAM', 'Celeste', 0, celeste),
  ]);
  expect(games.map((g) => [g.title, g.players])).toEqual([['Celeste', 2], ['Hades', 1]]);
  expect(hoursBoard([], 'igdb:1')).toBeNull();
});
