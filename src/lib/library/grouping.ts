import { randomUUID } from 'node:crypto';
import type { PlayStatus } from '@prisma/client';
import { db } from '@/lib/db';
import { isPlayStatus } from './play-status';

export type GroupingAction = 'merge' | 'split' | 'reset';
const MAX_ENTRIES = 200;

/**
 * Junta (todas no mesmo card), separa (uma por card) ou devolve ao automático.
 * Só mexe em entradas do próprio usuário; se alguma não for dele, não faz nada.
 */
export async function setGrouping(userId: string, action: GroupingAction, entryIds: unknown): Promise<boolean> {
  if (!['merge', 'split', 'reset'].includes(action)) return false;
  const ids = await ownedIds(userId, entryIds);
  if (!ids || (action !== 'reset' && ids.length < 2)) return false;

  if (action === 'merge') {
    await db.libraryEntry.updateMany({ where: { id: { in: ids }, userId }, data: { groupKey: `m:${randomUUID()}` } });
  } else if (action === 'reset') {
    await db.libraryEntry.updateMany({ where: { id: { in: ids }, userId }, data: { groupKey: null } });
  } else {
    await db.$transaction(ids.map((id) => db.libraryEntry.update({ where: { id, userId }, data: { groupKey: `s:${id}` } })));
  }
  return true;
}

/**
 * Marca todas as entradas de um card com o mesmo status (null apaga).
 * Mesma regra de dono que juntar/separar.
 */
export async function setPlayStatus(userId: string, entryIds: unknown, status: unknown): Promise<boolean> {
  if (status !== null && !isPlayStatus(status)) return false;
  const ids = await ownedIds(userId, entryIds);
  if (!ids) return false;
  await db.libraryEntry.updateMany({ where: { id: { in: ids }, userId }, data: { playStatus: status as PlayStatus | null } });
  return true;
}

export const MIN_SCORE = 1;
export const MAX_SCORE = 10;

/**
 * Nota do jogador (1 a 10, inteira) em todas as entradas de um card; null apaga.
 * Só vale para jogos que a pessoa tem: as entradas precisam ser dela.
 */
export async function setUserScore(userId: string, entryIds: unknown, score: unknown, now: Date = new Date()): Promise<boolean> {
  if (score !== null && !(Number.isInteger(score) && (score as number) >= MIN_SCORE && (score as number) <= MAX_SCORE)) return false;
  const ids = await ownedIds(userId, entryIds);
  if (!ids) return false;
  await db.libraryEntry.updateMany({
    where: { id: { in: ids }, userId },
    data: { userScore: score as number | null, scoredAt: score === null ? null : now },
  });
  return true;
}

/** Ids válidos, sem repetição e todos do usuário; senão null. */
async function ownedIds(userId: string, entryIds: unknown): Promise<string[] | null> {
  if (!Array.isArray(entryIds) || entryIds.length === 0 || entryIds.length > MAX_ENTRIES) return null;
  if (!entryIds.every((id) => typeof id === 'string' && id.length > 0 && id.length <= 64)) return null;
  const ids = [...new Set(entryIds as string[])];
  const owned = await db.libraryEntry.count({ where: { id: { in: ids }, userId } });
  return owned === ids.length ? ids : null;
}
