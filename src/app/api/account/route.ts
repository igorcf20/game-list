import { NextResponse } from 'next/server';
import { deleteAccount } from '@/lib/account';
import { currentUser, getSession } from '@/lib/session';
import { isSameOrigin } from '@/lib/http/guards';

export async function DELETE(req: Request) {
  if (!isSameOrigin(req.headers)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  await deleteAccount(user.id);
  const session = await getSession();
  session.destroy();
  return NextResponse.json({ deleted: true });
}
