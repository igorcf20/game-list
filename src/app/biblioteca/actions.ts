'use server';

import { revalidatePath } from 'next/cache';
import { currentUser } from '@/lib/session';
import { db } from '@/lib/db';
import { setGrouping, setPlayStatus, setUserScore, type GroupingAction } from '@/lib/library/grouping';
import type { PlayStatus } from '@prisma/client';
import { setVisibility, type Visibility } from '@/lib/library/public-profile';

export async function groupGames(action: GroupingAction, entryIds: string[]): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false };
  const ok = await setGrouping(user.id, action, entryIds);
  if (ok) revalidatePath('/biblioteca');
  return { ok };
}

export async function setStatus(entryIds: string[], status: PlayStatus | null): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false };
  const ok = await setPlayStatus(user.id, entryIds, status);
  if (ok) {
    revalidatePath('/biblioteca');
    revalidatePath('/sugestoes');
  }
  return { ok };
}

export async function setProfileVisibility(v: Visibility): Promise<{ ok: boolean; slug: string | null }> {
  const user = await currentUser();
  if (!user) return { ok: false, slug: null };
  try {
    const slug = await setVisibility(user.id, v);
    revalidatePath('/biblioteca');
    revalidatePath('/ranking/horas', 'layout');
    return { ok: true, slug };
  } catch (err) {
    console.error('profile visibility change failed', user.id, err);
    return { ok: false, slug: null };
  }
}

export async function setScore(entryIds: string[], score: number | null): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false };
  const ok = await setUserScore(user.id, entryIds, score);
  if (ok) {
    revalidatePath('/biblioteca');
    revalidatePath('/ranking');
  }
  return { ok };
}

export async function unlinkDiscord(): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false };
  await db.user.update({ where: { id: user.id }, data: { discordId: null, discordUsername: null, discordAvatar: null } });
  revalidatePath('/biblioteca');
  return { ok: true };
}
