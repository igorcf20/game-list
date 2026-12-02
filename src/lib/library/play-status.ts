import type { PlayStatus } from '@prisma/client';

/** Ordem em que aparecem na tela. */
export const PLAY_STATUSES = ['WANT', 'PLAYING', 'FINISHED', 'ABANDONED'] as const satisfies readonly PlayStatus[];

/** Como cada status aparece na URL do filtro (?status=jogando). */
export const STATUS_SLUG: Record<PlayStatus, string> = {
  WANT: 'quero-jogar',
  PLAYING: 'jogando',
  FINISHED: 'terminei',
  ABANDONED: 'abandonei',
};

/** Filtro de status: um status ou "sem status". */
export type StatusFilter = PlayStatus | 'NONE';

export function parseStatusFilter(raw: string | undefined): StatusFilter | null {
  if (raw === 'sem-status') return 'NONE';
  const hit = PLAY_STATUSES.find((s) => STATUS_SLUG[s] === raw);
  return hit ?? null;
}

export function statusFilterSlug(f: StatusFilter): string {
  return f === 'NONE' ? 'sem-status' : STATUS_SLUG[f];
}

// Se as entradas de um card discordam (por exemplo, depois de juntar dois cards), vale a mais forte.
const STRENGTH: Record<PlayStatus, number> = { PLAYING: 4, FINISHED: 3, ABANDONED: 2, WANT: 1 };

export function strongestStatus(values: (PlayStatus | null)[]): PlayStatus | null {
  let best: PlayStatus | null = null;
  for (const v of values) if (v && (!best || STRENGTH[v] > STRENGTH[best])) best = v;
  return best;
}

export function isPlayStatus(v: unknown): v is PlayStatus {
  return typeof v === 'string' && (PLAY_STATUSES as readonly string[]).includes(v);
}
