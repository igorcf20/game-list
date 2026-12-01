'use server';

import { revalidatePath } from 'next/cache';
import { currentUser } from '@/lib/session';
import { setGrouping, type GroupingAction } from '@/lib/library/grouping';

export async function groupGames(action: GroupingAction, entryIds: string[]): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false };
  const ok = await setGrouping(user.id, action, entryIds);
  if (ok) revalidatePath('/biblioteca');
  return { ok };
}
