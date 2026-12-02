import type { Locale } from '@/i18n/locale';
import { messages } from '@/i18n/messages';
import { STORES, STORE_LABEL as LABEL } from './stores';
import type { UnifiedGame } from './query';

const HEADERS: Record<Locale, string[]> = {
  pt: ['Jogo', 'Lojas', 'Nota da crítica', 'Nota dos jogadores', 'Steam (% positivas)', 'Avaliações na Steam', 'Lançamento', 'Gêneros', 'Status', 'Horas jogadas', 'Minha nota'],
  en: ['Game', 'Stores', 'Critic score', 'Player score', 'Steam (% positive)', 'Steam reviews', 'Release year', 'Genres', 'Status', 'Hours played', 'My score'],
};
const LINK_HEADER: Record<Locale, string> = { pt: 'Link', en: 'Link' };

/** Campo CSV seguro: aspas quando preciso e sem virar fórmula no Excel/Sheets. */
export function csvCell(v: string | number | null): string {
  if (v === null) return '';
  let s = String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Planilha da biblioteca (com BOM para o Excel abrir acentos certo). */
export function libraryCsv(games: UnifiedGame[], locale: Locale): string {
  const header = [...HEADERS[locale], ...STORES.map((s) => `${LINK_HEADER[locale]} ${LABEL[s]}`)];
  const rows = games.map((g) => {
    const d = g.details;
    const links = STORES.map((s) => g.entries.find((e) => e.store === s)?.url ?? null);
    return [
      g.title,
      g.stores.map((s) => LABEL[s]).join(' + '),
      d.criticRating,
      d.userRating,
      d.steam ? Math.round((d.steam.positive / d.steam.total) * 100) : null,
      d.steam?.total ?? null,
      d.year,
      d.genres.join(' / ') || null,
      g.status ? messages[locale][`status_${g.status}`] : null,
      g.playtimeMinutes === null ? null : Math.round((g.playtimeMinutes / 60) * 10) / 10,
      g.userScore,
      ...links,
    ];
  });
  return '﻿' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
