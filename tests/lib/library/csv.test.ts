import { csvCell, libraryCsv } from '@/lib/library/csv';
import type { UnifiedGame } from '@/lib/library/query';

const g = (over: Partial<UnifiedGame> = {}): UnifiedGame => ({
  key: 'k',
  title: 'Hades',
  coverUrl: null,
  stores: ['STEAM', 'EPIC'],
  entries: [
    { id: '1', store: 'STEAM', title: 'Hades', url: 'https://store.steampowered.com/app/1145360/', direct: true },
    { id: '2', store: 'EPIC', title: 'Hades', url: 'https://store.epicgames.com/p/hades', direct: true },
  ],
  manual: false,
  addedAt: 0,
  playtimeMinutes: null,
  playtimeRecent: null,
  igdbId: null,
  similarIds: [],
  status: null,
  userScore: null,
  details: { criticRating: 93, criticCount: 41, userRating: 90, userCount: 10, year: 2020, genres: ['Indie', 'RPG'], steam: { positive: 97, total: 100 } },
  ...over,
});

test('cabeçalho no idioma, BOM e linha com notas e links', () => {
  const csv = libraryCsv([g({ status: 'FINISHED', playtimeMinutes: 90, userScore: 9 })], 'pt');
  expect(csv.startsWith('﻿Jogo,Lojas,Nota da crítica')).toBe(true);
  const line = csv.trim().split('\r\n')[1];
  expect(line).toBe('Hades,Steam + Epic,93,90,97,100,2020,Indie / RPG,Terminei,1.5,9,https://store.steampowered.com/app/1145360/,,https://store.epicgames.com/p/hades,');
  expect(libraryCsv([], 'en').startsWith('﻿Game,Stores,Critic score')).toBe(true);
});

test('sem notas deixa células vazias', () => {
  const line = libraryCsv([g({ details: { criticRating: null, criticCount: null, userRating: null, userCount: null, year: null, genres: [], steam: null } })], 'pt')
    .trim()
    .split('\r\n')[1];
  expect(line.startsWith('Hades,Steam + Epic,,,,,,,')).toBe(true);
});

test('aspas, vírgula e fórmulas não quebram a planilha', () => {
  expect(csvCell('Tom Clancy\'s "The Division", Gold')).toBe('"Tom Clancy\'s ""The Division"", Gold"');
  expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
  expect(csvCell('-1 Game')).toBe("'-1 Game");
  expect(csvCell(null)).toBe('');
  expect(csvCell(42)).toBe('42');
});
