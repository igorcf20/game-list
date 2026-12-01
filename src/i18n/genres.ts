import type { Locale } from './locale';

// Gêneros da IGDB (lista fixa, em inglês) com nome em português.
const PT: Record<string, string> = {
  'Point-and-click': 'Point-and-click',
  Fighting: 'Luta',
  Shooter: 'Tiro',
  Music: 'Música',
  Platform: 'Plataforma',
  Puzzle: 'Quebra-cabeça',
  Racing: 'Corrida',
  'Real Time Strategy (RTS)': 'Estratégia em tempo real',
  'Role-playing (RPG)': 'RPG',
  Simulator: 'Simulação',
  Sport: 'Esporte',
  Strategy: 'Estratégia',
  'Turn-based strategy (TBS)': 'Estratégia por turnos',
  Tactical: 'Tático',
  "Hack and slash/Beat 'em up": 'Hack and slash',
  'Quiz/Trivia': 'Perguntas',
  Pinball: 'Pinball',
  Adventure: 'Aventura',
  Indie: 'Indie',
  Arcade: 'Arcade',
  'Visual Novel': 'Visual novel',
  'Card & Board Game': 'Cartas e tabuleiro',
  MOBA: 'MOBA',
};
const EN: Record<string, string> = {
  'Role-playing (RPG)': 'RPG',
  'Real Time Strategy (RTS)': 'Real-time strategy',
  'Turn-based strategy (TBS)': 'Turn-based strategy',
  "Hack and slash/Beat 'em up": 'Hack and slash',
};

export function genreLabel(genre: string, locale: Locale): string {
  return (locale === 'pt' ? PT : EN)[genre] ?? genre;
}
