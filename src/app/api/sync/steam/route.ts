import { NextResponse } from 'next/server';
import { scheduleEnrichment } from '@/lib/igdb/run';
import { currentUser } from '@/lib/session';
import { isSameOrigin } from '@/lib/http/guards';
import { runSteamSync } from '@/lib/sync/run-steam-sync';

export const maxDuration = 60;

export async function POST(req: Request) {
  if (!isSameOrigin(req.headers)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const result = await runSteamSync(user.id);
  if (result.status === 'OK') scheduleEnrichment();
  return NextResponse.json(result);
}
