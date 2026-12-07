import { randomBytes } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { db } from '@/lib/db';

const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789'; // sem 0/o, 1/l
const SLUG_LENGTH = 10;

/** Código curto e aleatório: não dá para adivinhar o link de outra pessoa. */
export function newSlug(bytes: Buffer = randomBytes(SLUG_LENGTH)): string {
  return [...bytes.subarray(0, SLUG_LENGTH)].map((b) => ALPHABET[b % ALPHABET.length]).join('');
}

export function isSlug(v: string): boolean {
  return v.length === SLUG_LENGTH && [...v].every((c) => ALPHABET.includes(c));
}

/** Liga o link público (mantém o mesmo se já existir) e devolve o código. */
export async function enablePublicProfile(userId: string): Promise<string> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { publicSlug: true } });
    if (user.publicSlug) return user.publicSlug;
    try {
      const { publicSlug } = await db.user.update({ where: { id: userId }, data: { publicSlug: newSlug() }, select: { publicSlug: true } });
      return publicSlug!;
    } catch (err) {
      // Colisão de código (raríssima): tenta outro.
      if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')) throw err;
    }
  }
  throw new Error('não foi possível gerar o link público');
}

/** Desliga o link. Ligar de novo gera outro código, então o link antigo para de funcionar. */
export async function disablePublicProfile(userId: string): Promise<void> {
  await db.user.update({ where: { id: userId }, data: { publicSlug: null, showHours: false } });
}

export const VISIBILITIES = ['hidden', 'public', 'public-hours'] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export function visibilityOf(user: { publicSlug: string | null; showHours: boolean }): Visibility {
  if (!user.publicSlug) return 'hidden';
  return user.showHours ? 'public-hours' : 'public';
}

/**
 * Oculto: sem link, fora do ranking de horas. Público: perfil sem horas.
 * Público com horas: perfil com horas e entra no ranking de horas por jogo.
 * Devolve o código do link (null quando oculto).
 */
export async function setVisibility(userId: string, v: unknown): Promise<string | null> {
  if (!(VISIBILITIES as readonly unknown[]).includes(v)) throw new Error('visibilidade inválida');
  if (v === 'hidden') {
    await db.user.update({ where: { id: userId }, data: { publicSlug: null, showHours: false } });
    return null;
  }
  const slug = await enablePublicProfile(userId);
  await db.user.update({ where: { id: userId }, data: { showHours: v === 'public-hours' } });
  return slug;
}

export async function publicProfileUser(slug: string) {
  if (!isSlug(slug)) return null;
  return db.user.findUnique({
    where: { publicSlug: slug },
    select: { id: true, displayName: true, avatarUrl: true, showHours: true, discordId: true, discordUsername: true, discordAvatar: true },
  });
}
