import { NextResponse } from 'next/server';
import { buildSteamLoginUrl } from '@/lib/steam/openid';
import { appUrl } from '@/lib/env';

export function GET() {
  return NextResponse.redirect(buildSteamLoginUrl(`${appUrl()}/api/auth/steam/callback`, appUrl()));
}
