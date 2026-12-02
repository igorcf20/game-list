import type { Game, PlayStatus } from '@prisma/client';
import type { UnifiedGame } from '@/lib/library/query';
import { buildSuggestions, candidateIds } from '@/lib/suggestions/engine';

let n = 0;
function owned(title: string, o: { hours?: number | null; recent?: number; genres?: string[]; critic?: number | null; igdbId?: number; similar?: number[]; status?: PlayStatus; score?: number } = {}): UnifiedGame {
  n += 1;
  return {
    key: `k${n}`,
    title,
    coverUrl: null,
    stores: ['STEAM'],
    entries: [{ id: `e${n}`, store: 'STEAM', title, url: 'https://x', direct: true }],
    manual: false,
    addedAt: 0,
    playtimeMinutes: o.hours === undefined ? 0 : o.hours === null ? null : o.hours * 60,
    playtimeRecent: (o.recent ?? 0) * 60,
    igdbId: o.igdbId ?? null,
    similarIds: o.similar ?? [],
    status: o.status ?? null,
    userScore: o.score ?? null,
    details: { criticRating: o.critic ?? null, criticCount: null, userRating: null, userCount: null, year: null, genres: o.genres ?? [], steam: null },
  };
}
const catalogGame = (id: number, name: string, extra: Partial<Game> = {}): Game => ({
  id, name, slug: null, coverUrl: null, criticRating: null, criticRatingCount: null, userRating: null, userRatingCount: null,
  releaseDate: null, genres: [], storeLinks: null, similarIds: [], updatedAt: new Date(0), ...extra,
});

describe('com tempo de jogo', () => {
  const lib = () => [
    owned('Hades', { hours: 120, genres: ['Role-playing (RPG)', 'Indie'], igdbId: 1, similar: [10, 11, 2] }),
    owned('Elden Ring', { hours: 300, recent: 10, genres: ['Role-playing (RPG)'], igdbId: 2, similar: [10, 12] }),
    owned('Rocket League', { hours: 2, genres: ['Sport'], igdbId: 3, similar: [13] }),
    owned('Pillars of Eternity', { hours: 0, genres: ['Role-playing (RPG)'], critic: 89 }),
    owned('FIFA', { hours: 0, genres: ['Sport'], critic: 80 }),
    owned('Jogado e largado', { hours: 5, genres: ['Role-playing (RPG)'] }),
    owned('Jogo da GOG', { hours: null, genres: ['Role-playing (RPG)'] }),
  ];
  const catalog = [
    catalogGame(10, 'Dark Souls III', { criticRating: 89, genres: ['Role-playing (RPG)'], storeLinks: { STEAM: 'https://store.steampowered.com/app/374320/' } }),
    catalogGame(11, 'Bastion', { criticRating: 86, genres: ['Indie'] }),
    catalogGame(12, 'Sekiro', { criticRating: 90, genres: ['Adventure'] }),
    catalogGame(13, 'Car Ball', { criticRating: 60, genres: ['Sport'] }),
  ];

  test('mais jogados por horas, com o que joga agora na frente', () => {
    const s = buildSuggestions(lib(), catalog);
    expect(s.hasPlaytime).toBe(true);
    expect(s.favorites.map((f) => [f.game.title, f.hours, f.recentHours])).toEqual([
      ['Elden Ring', 300, 10],
      ['Hades', 120, 0],
      ['Jogado e largado', 5, 0],
      ['Rocket League', 2, 0],
    ]);
    expect(s.topGenres[0]).toBe('Role-playing (RPG)');
  });

  test('"você já tem": só o que não jogou, gênero favorito primeiro', () => {
    const s = buildSuggestions(lib(), catalog);
    expect(s.backlog.map((b) => b.game.title)).toEqual(['Pillars of Eternity', 'FIFA']);
    expect(s.backlog[0].reason).toEqual({ kind: 'genre', genre: 'Role-playing (RPG)' });
  });

  test('"para descobrir": parecidos que não tem, votados pelos favoritos', () => {
    const s = buildSuggestions(lib(), catalog);
    expect(s.discover.map((d) => d.title)).toEqual(['Dark Souls III', 'Sekiro', 'Bastion', 'Car Ball']);
    expect(s.discover[0]).toMatchObject({
      reason: { kind: 'similar', to: 'Elden Ring' },
      links: [{ store: 'STEAM', url: 'https://store.steampowered.com/app/374320/' }],
      criticRating: 89,
    });
  });

  test('não sugere o que já tem, nem por id nem por nome', () => {
    const library = [...lib(), owned('Bastion', { hours: 1 })];
    const ids = buildSuggestions(library, [...catalog, catalogGame(2, 'Elden Ring')]).discover.map((d) => d.title);
    expect(ids).not.toContain('Bastion');
    expect(ids).not.toContain('Elden Ring');
  });
});

test('sem tempo de jogo: usa a biblioteca inteira como gosto', () => {
  const s = buildSuggestions(
    [owned('A', { hours: null, genres: ['Shooter'], critic: 90 }), owned('B', { hours: null, genres: ['Shooter'] }), owned('C', { hours: null, genres: ['Puzzle'] })],
    [],
  );
  expect(s.hasPlaytime).toBe(false);
  expect(s.favorites).toEqual([]);
  expect(s.backlog.map((b) => b.game.title)).toEqual(['A', 'B', 'C']);
});

test('biblioteca vazia não quebra', () => {
  expect(buildSuggestions([], [])).toEqual({ hasPlaytime: false, favorites: [], playing: [], topGenres: [], backlog: [], discover: [] });
});

test('ids candidatos sem repetição', () => {
  expect(candidateIds([owned('A', { similar: [1, 2] }), owned('B', { similar: [2, 3] })])).toEqual([1, 2, 3]);
});

test('"você já tem": jogo sem informação só completa a lista quando falta sugestão', () => {
  const informed = (i: number) => owned(`Bom ${i}`, { hours: 0, genres: ['Shooter'], critic: 80 });
  const blank = (i: number) => owned(`Vazio ${i}`, { hours: 0 });
  const base = [owned('Fav', { hours: 50, genres: ['Shooter'] })];
  const many = buildSuggestions([...base, ...[1, 2, 3, 4].map(informed), ...[1, 2].map(blank)], []).backlog.map((b) => b.game.title);
  expect(many).toEqual(['Bom 1', 'Bom 2', 'Bom 3', 'Bom 4']);
  const few = buildSuggestions([...base, informed(1), ...[1, 2, 3, 4, 5, 6].map(blank)], []).backlog.map((b) => b.game.title);
  expect(few).toEqual(['Bom 1', 'Vazio 1', 'Vazio 2', 'Vazio 3', 'Vazio 4', 'Vazio 5']);
});

test('status: terminado/abandonado/jogando saem do "você já tem"; "quero jogar" entra na frente', () => {
  const lib = [
    owned('Hades', { hours: 100, genres: ['RPG'] }),
    owned('Celeste', { hours: 0, genres: ['RPG'], critic: 94, status: 'FINISHED' }),
    owned('Inside', { hours: 0, genres: ['RPG'], critic: 93, status: 'ABANDONED' }),
    owned('Hollow Knight', { hours: 0, genres: ['RPG'], critic: 90, status: 'PLAYING' }),
    owned('Tunic', { hours: 0, genres: ['RPG'], critic: 85 }),
    owned('Outer Wilds', { hours: 30, genres: ['Adventure'], critic: 85, status: 'WANT' }),
  ];
  const s = buildSuggestions(lib, []);
  // "Quero jogar" entra mesmo com 30 h jogadas, e o bônus põe na frente.
  expect(s.backlog.map((b) => b.game.title)).toEqual(['Outer Wilds', 'Tunic']);
  expect(s.backlog[0].reason).toEqual({ kind: 'want' });
  expect(s.playing.map((g) => g.title)).toEqual(['Hollow Knight']);
});

test('jogo abandonado não puxa parecidos', () => {
  const lib = [owned('Hades', { hours: 100, igdbId: 1, similar: [10], status: 'ABANDONED' }), owned('Celeste', { hours: 1, igdbId: 2, similar: [11] })];
  const s = buildSuggestions(lib, [catalogGame(10, 'Bastion'), catalogGame(11, 'Super Meat Boy')]);
  expect(s.discover.map((d) => d.title)).toEqual(['Super Meat Boy']);
});

test('a nota do jogador puxa o gosto: gênero de jogo com nota alta vem primeiro', () => {
  const lib = [
    owned('A', { hours: null, genres: ['Puzzle'], score: 10 }),
    owned('B', { hours: null, genres: ['Shooter'], score: 2 }),
    owned('C', { hours: null, genres: ['Shooter'] }),
    owned('D', { hours: null, genres: ['Puzzle'] }),
  ];
  expect(buildSuggestions(lib, []).topGenres[0]).toBe('Puzzle');
});
