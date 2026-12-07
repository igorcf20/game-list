import { timingSafeEqual } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { appUrl } from '@/lib/env';
import { currentUser } from '@/lib/session';
import { DISCORD_STATE_COOKIE, discordCredsFromEnv, fetchDiscordProfile, linkDiscord } from '@/lib/discord';

export async function GET(req: NextRequest) {
  const done = (result: string) => {
    const res = NextResponse.redirect(`${appUrl()}/biblioteca?discord=${result}`);
    res.cookies.set(DISCORD_STATE_COOKIE, '', { maxAge: 0, path: '/api/auth/discord' });
    return res;
  };

  const user = await currentUser();
  if (!user) return NextResponse.redirect(`${appUrl()}/`);
  const creds = discordCredsFromEnv();
  if (!creds) return done('indisponivel');

  const params = req.nextUrl.searchParams;
  const state = params.get('state') ?? '';
  const expected = req.cookies.get(DISCORD_STATE_COOKIE)?.value ?? '';
  const sameState = state.length > 0 && state.length === expected.length && timingSafeEqual(Buffer.from(state), Buffer.from(expected));
  const code = params.get('code');
  // Pessoa cancelou no Discord, ou state não bate.
  if (!sameState || !code || code.length > 200) return done('erro');

  try {
    const profile = await fetchDiscordProfile(code, creds, `${appUrl()}/api/auth/discord/callback`);
    if (!profile) return done('erro');
    return done((await linkDiscord(user.id, profile)) === 'ok' ? 'ok' : 'em-uso');
  } catch (err) {
    console.error('discord link failed', user.id, err);
    return done('erro');
  }
}
