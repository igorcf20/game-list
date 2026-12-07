import { unifyEntries, type EntryWithGame } from '@/lib/library/query';
import { keyResolver } from './community';

/** Dono das entradas, só com o que o perfil público já mostra. */
export type HoursPlayer = {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  publicSlug: string | null;
  showHours: boolean;
  discordId: string | null;
  discordUsername: string | null;
};
export type HoursEntry = EntryWithGame & { user: HoursPlayer };

export type HoursGame = { key: string; title: string; coverUrl: string | null; players: number; totalMinutes: number; topMinutes: number };
export type HoursRow = { player: HoursPlayer & { publicSlug: string }; minutes: number };
export type HoursBoard = { game: HoursGame; rows: HoursRow[] };

/** Só entra quem tem perfil público e escolheu mostrar as horas. */
export function canShowHours(p: HoursPlayer): p is HoursPlayer & { publicSlug: string } {
  return p.publicSlug !== null && p.showHours;
}

/**
 * Uma linha por pessoa por jogo: horas somadas das lojas que informam (o mesmo card da biblioteca).
 * Quem não permite mostrar as horas é ignorado aqui, mesmo que a consulta o traga.
 */
function collect(entries: HoursEntry[]): Map<string, { game: Omit<HoursGame, 'players' | 'totalMinutes' | 'topMinutes'>; rows: HoursRow[] }> {
  const allowed = entries.filter((e) => canShowHours(e.user) && (e.playtimeMinutes ?? 0) > 0);
  const keyOf = keyResolver(allowed);
  const byUser = new Map<string, HoursEntry[]>();
  for (const e of allowed) byUser.set(e.userId, [...(byUser.get(e.userId) ?? []), e]);

  const games = new Map<string, { game: Omit<HoursGame, 'players' | 'totalMinutes' | 'topMinutes'>; rows: HoursRow[] }>();
  for (const list of byUser.values()) {
    const player = list[0].user as HoursPlayer & { publicSlug: string };
    const seen = new Map<string, HoursRow>();
    for (const card of unifyEntries(list)) {
      if (!card.playtimeMinutes) continue;
      const key = keyOf(card);
      let g = games.get(key);
      if (!g) games.set(key, (g = { game: { key, title: card.title, coverUrl: card.coverUrl }, rows: [] }));
      if (!g.game.coverUrl && card.coverUrl) g.game.coverUrl = card.coverUrl;
      // Mesmo jogo em dois cards (separados à mão): soma numa linha só.
      const row = seen.get(key);
      if (row) row.minutes += card.playtimeMinutes;
      else {
        const r = { player, minutes: card.playtimeMinutes };
        seen.set(key, r);
        g.rows.push(r);
      }
    }
  }
  return games;
}

const summary = (g: { game: Omit<HoursGame, 'players' | 'totalMinutes' | 'topMinutes'>; rows: HoursRow[] }): HoursGame => ({
  ...g.game,
  players: g.rows.length,
  totalMinutes: g.rows.reduce((a, r) => a + r.minutes, 0),
  topMinutes: Math.max(...g.rows.map((r) => r.minutes)),
});

/** Jogos com ranking de horas, os com mais jogadores primeiro. */
export function hoursGames(entries: HoursEntry[]): HoursGame[] {
  return [...collect(entries).values()]
    .map(summary)
    .sort((a, b) => b.players - a.players || b.totalMinutes - a.totalMinutes || a.title.localeCompare(b.title));
}

/** Ranking de um jogo: quem jogou mais horas primeiro. */
export function hoursBoard(entries: HoursEntry[], key: string): HoursBoard | null {
  const g = collect(entries).get(key);
  if (!g) return null;
  return { game: summary(g), rows: [...g.rows].sort((a, b) => b.minutes - a.minutes || a.player.displayName.localeCompare(b.player.displayName)) };
}

/** Campos do usuário que a consulta do ranking precisa (nada além do que o perfil público mostra). */
export const HOURS_USER_SELECT = {
  id: true,
  displayName: true,
  avatarUrl: true,
  publicSlug: true,
  showHours: true,
  discordId: true,
  discordUsername: true,
} as const;

/** Filtro do banco: entradas com horas de quem permite mostrar. */
export const HOURS_WHERE = { playtimeMinutes: { gt: 0 }, user: { showHours: true, publicSlug: { not: null } } } as const;
