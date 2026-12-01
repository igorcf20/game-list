import { getIronSession, type SessionOptions } from 'iron-session';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { User } from '@prisma/client';
import { db } from '@/lib/db';

export type SessionData = { userId?: string };

function sessionOptions(): SessionOptions {
  const password = process.env.SESSION_SECRET;
  if (!password || password.length < 32) throw new Error('SESSION_SECRET precisa ter pelo menos 32 caracteres');
  return {
    password,
    cookieName: 'bg_session',
    cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' },
  };
}

export async function getSession() {
  return getIronSession<SessionData>(await cookies(), sessionOptions());
}

/** Usuário logado ou null, sem redirecionar (para rotas de API). */
export async function currentUser(): Promise<User | null> {
  const session = await getSession();
  if (!session.userId) return null;
  return db.user.findUnique({ where: { id: session.userId } });
}

/** Usuário logado; sem sessão, volta para a página inicial. */
export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) redirect('/');
  return user;
}
