import { randomUUID } from 'node:crypto';
import { db } from '@/lib/db';

export type GroupingAction = 'merge' | 'split' | 'reset';
const MAX_ENTRIES = 200;

/**
 * Junta (todas no mesmo card), separa (uma por card) ou devolve ao automático.
 * Só mexe em entradas do próprio usuário; se alguma não for dele, não faz nada.
 */
export async function setGrouping(userId: string, action: GroupingAction, entryIds: unknown): Promise<boolean> {
  if (!['merge', 'split', 'reset'].includes(action)) return false;
  if (!Array.isArray(entryIds) || entryIds.length === 0 || entryIds.length > MAX_ENTRIES) return false;
  if (!entryIds.every((id) => typeof id === 'string' && id.length > 0 && id.length <= 64)) return false;
  const ids = [...new Set(entryIds as string[])];
  if (action !== 'reset' && ids.length < 2) return false;

  const owned = await db.libraryEntry.count({ where: { id: { in: ids }, userId } });
  if (owned !== ids.length) return false;

  if (action === 'merge') {
    await db.libraryEntry.updateMany({ where: { id: { in: ids }, userId }, data: { groupKey: `m:${randomUUID()}` } });
  } else if (action === 'reset') {
    await db.libraryEntry.updateMany({ where: { id: { in: ids }, userId }, data: { groupKey: null } });
  } else {
    await db.$transaction(ids.map((id) => db.libraryEntry.update({ where: { id, userId }, data: { groupKey: `s:${id}` } })));
  }
  return true;
}
