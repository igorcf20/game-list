import { normalizeTitle } from '@/lib/titles';

test('ignora marcas, pontuação e caixa', () => {
  expect(normalizeTitle('DOOM®')).toBe(normalizeTitle('Doom'));
  expect(normalizeTitle('The Witcher® 3: Wild Hunt')).toBe('the witcher 3 wild hunt');
  expect(normalizeTitle('Hades™')).toBe('hades');
});

test('normaliza acentos e espaços', () => {
  expect(normalizeTitle('  Pokémon   Legends ')).toBe('pokemon legends');
});

test('não junta jogos diferentes', () => {
  expect(normalizeTitle('Hades II')).not.toBe(normalizeTitle('Hades'));
});
