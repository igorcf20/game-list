'use server';

import { revalidatePath } from 'next/cache';
import { currentUser } from '@/lib/session';
import { createExtensionToken, revokeExtensionTokens } from '@/lib/extension-token';

export async function connectExtension(): Promise<{ token: string | null }> {
  const user = await currentUser();
  if (!user) return { token: null };
  return { token: await createExtensionToken(user.id) };
}

export async function disconnectExtensions(): Promise<void> {
  const user = await currentUser();
  if (user) await revokeExtensionTokens(user.id);
  revalidatePath('/extensao');
}
