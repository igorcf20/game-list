import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { appUrl } from '@/lib/env';
import { currentUser } from '@/lib/session';
import { DISCORD_STATE_COOKIE, discordAuthUrl, discordCredsFromEnv } from '@/lib/discord';

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.redirect(`${appUrl()}/`);
  const creds = discordCredsFromEnv();
  if (!creds) return NextResponse.redirect(`${appUrl()}/biblioteca?discord=indisponivel`);

  // O "state" volta do Discord e precisa bater com o cookie: impede que alguém ligue a conta dele à sua.
  const state = randomBytes(24).toString('base64url');
  const res = NextResponse.redirect(discordAuthUrl(creds.clientId, `${appUrl()}/api/auth/discord/callback`, state));
  res.cookies.set(DISCORD_STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 600,
    path: '/api/auth/discord',
  });
  return res;
}
