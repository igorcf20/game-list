import { NextResponse, type NextRequest } from 'next/server';
import { verifySteamAssertion } from '@/lib/steam/openid';
import { fetchSteamProfile } from '@/lib/steam/profile';
import { appUrl, steamApiKey } from '@/lib/env';
import { db } from '@/lib/db';
import { getSession } from '@/lib/session';
import { runSteamSync } from '@/lib/sync/run-steam-sync';

export async function GET(req: NextRequest) {
  const steamId = await verifySteamAssertion(req.nextUrl.searchParams, fetch);
  if (!steamId) return NextResponse.redirect(`${appUrl()}/?erro=login`);

  const profile = await fetchSteamProfile(steamId, steamApiKey(), fetch);
  const user = await db.user.upsert({
    where: { steamId },
    create: { steamId, ...profile },
    update: profile,
  });

  const firstSync = await db.storeSync.findUnique({ where: { userId_store: { userId: user.id, store: 'STEAM' } } });
  if (!firstSync) await runSteamSync(user.id);

  const session = await getSession();
  session.userId = user.id;
  await session.save();
  return NextResponse.redirect(`${appUrl()}/biblioteca`);
}
