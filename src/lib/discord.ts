import { Prisma } from '@prisma/client';
import { db } from '@/lib/db';

export type DiscordCreds = { clientId: string; clientSecret: string };
export type DiscordProfile = { id: string; username: string; avatarUrl: string | null };

const API = 'https://discord.com/api/v10';
export const DISCORD_STATE_COOKIE = 'bg_discord_state';

export function discordCredsFromEnv(env: NodeJS.ProcessEnv = process.env): DiscordCreds | null {
  const clientId = env.DISCORD_CLIENT_ID;
  const clientSecret = env.DISCORD_CLIENT_SECRET;
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

/** Login do Discord só com o escopo "identify": id, nome e avatar. Nada de servidores, e-mail ou mensagens. */
export function discordAuthUrl(clientId: string, redirectUri: string, state: string): string {
  const p = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri, response_type: 'code', scope: 'identify', state, prompt: 'none' });
  return `https://discord.com/oauth2/authorize?${p}`;
}

export function discordProfileUrl(id: string): string {
  return `https://discord.com/users/${id}`;
}

/**
 * Troca o código pelo token, lê o perfil e descarta o token (não guardamos nada além do perfil).
 * null se o Discord recusar ou responder algo inesperado.
 */
export async function fetchDiscordProfile(
  code: string,
  creds: DiscordCreds,
  redirectUri: string,
  fetchFn: typeof fetch = fetch,
): Promise<DiscordProfile | null> {
  const tokenRes = await fetchFn(`${API}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: creds.clientId,
      client_secret: creds.clientSecret,
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
    }),
  });
  if (!tokenRes.ok) return null;
  const token = (await tokenRes.json()) as { access_token?: unknown; token_type?: unknown };
  if (typeof token.access_token !== 'string' || token.token_type !== 'Bearer') return null;

  const meRes = await fetchFn(`${API}/users/@me`, { headers: { Authorization: `Bearer ${token.access_token}` } });
  if (!meRes.ok) return null;
  return parseDiscordUser(await meRes.json());
}

export function parseDiscordUser(raw: unknown): DiscordProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const u = raw as { id?: unknown; username?: unknown; avatar?: unknown };
  if (typeof u.id !== 'string' || !/^\d{15,22}$/.test(u.id)) return null;
  if (typeof u.username !== 'string' || u.username.length === 0 || u.username.length > 64) return null;
  const avatar = typeof u.avatar === 'string' && /^(a_)?[0-9a-f]{32}$/.test(u.avatar) ? u.avatar : null;
  return {
    id: u.id,
    username: u.username,
    avatarUrl: avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${avatar}.png?size=64` : null,
  };
}

/** Liga a conta do Discord ao usuário. Uma conta do Discord só pode estar ligada a um perfil. */
export async function linkDiscord(userId: string, p: DiscordProfile): Promise<'ok' | 'taken'> {
  const other = await db.user.findUnique({ where: { discordId: p.id }, select: { id: true } });
  if (other && other.id !== userId) return 'taken';
  try {
    await db.user.update({ where: { id: userId }, data: { discordId: p.id, discordUsername: p.username, discordAvatar: p.avatarUrl } });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') return 'taken';
    throw err;
  }
  return 'ok';
}
