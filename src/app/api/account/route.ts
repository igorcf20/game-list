import { NextResponse } from 'next/server';
import { deleteAccount } from '@/lib/account';
import { currentUser, getSession } from '@/lib/session';

export async function DELETE() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  await deleteAccount(user.id);
  const session = await getSession();
  session.destroy();
  return NextResponse.json({ deleted: true });
}
