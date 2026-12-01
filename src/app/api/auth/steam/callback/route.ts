import { NextResponse, type NextRequest } from 'next/server';
import { scheduleEnrichment } from '@/lib/igdb/run';
import { verifySteamAssertion } from '@/lib/steam/openid';
import { consumeNonce } from '@/lib/steam/nonce';
import { fetchSteamProfile } from '@/lib/steam/profile';
import { appUrl, steamApiKey } from '@/lib/env';
import { db } from '@/lib/db';
import { getSession } from '@/lib/session';
import { runSteamSync } from '@/lib/sync/run-steam-sync';

export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const steamId = await verifySteamAssertion(params, fetch, { returnTo: `${appUrl()}/api/auth/steam/callback` });
  if (!steamId || !(await consumeNonce(params.get('openid.response_nonce')!))) {
    return NextResponse.redirect(`${appUrl()}/?erro=login`);
  }

  const profile = await fetchSteamProfile(steamId, steamApiKey(), fetch);
  const user = await db.user.upsert({
    where: { steamId },
    create: { steamId, ...profile },
    update: profile,
  });

  const session = await getSession();
  session.userId = user.id;
  await session.save();

  // Primeira entrada: traz a biblioteca já. Uma falha aqui não impede o login;
  // fica registrada como ERROR e a página mostra o aviso.
  const firstSync = await db.storeSync.findUnique({ where: { userId_store: { userId: user.id, store: 'STEAM' } } });
  if (!firstSync) {
    try {
      const result = await runSteamSync(user.id);
      if (result.status === 'OK') scheduleEnrichment();
    } catch (err) {
      console.error('first steam sync failed', user.id, err);
    }
  }

  return NextResponse.redirect(`${appUrl()}/biblioteca`);
}
