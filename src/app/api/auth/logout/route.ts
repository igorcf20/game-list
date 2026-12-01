import { NextResponse } from 'next/server';
import { appUrl } from '@/lib/env';
import { getSession } from '@/lib/session';
import { isSameOrigin } from '@/lib/http/guards';

export async function POST(req: Request) {
  if (!isSameOrigin(req.headers)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const session = await getSession();
  session.destroy();
  return NextResponse.redirect(`${appUrl()}/`, { status: 303 });
}
