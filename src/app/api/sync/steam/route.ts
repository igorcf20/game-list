import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/session';
import { runSteamSync } from '@/lib/sync/run-steam-sync';

export async function POST() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  return NextResponse.json(await runSteamSync(user.id));
}
