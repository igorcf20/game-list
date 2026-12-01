'use server';

import { currentUser } from '@/lib/session';
import { createExtensionToken } from '@/lib/extension-token';

export async function connectExtension(): Promise<{ token: string | null }> {
  const user = await currentUser();
  if (!user) return { token: null };
  return { token: await createExtensionToken(user.id) };
}
