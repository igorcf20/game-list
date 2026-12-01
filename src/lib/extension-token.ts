import { createHash, randomBytes } from 'node:crypto';
import { db } from '@/lib/db';

const MAX_TOKENS = 3;

const hash = (token: string) => createHash('sha256').update(token).digest('hex');

/** Cria um token novo e devolve o valor em texto. Ele só existe nesta resposta. */
export async function createExtensionToken(userId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await db.extensionToken.create({ data: { userId, tokenHash: hash(token) } });
  // Mantém só os mais recentes: cada clique em "Conectar" não deixa tokens velhos valendo para sempre.
  const keep = await db.extensionToken.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: MAX_TOKENS,
    select: { id: true },
  });
  await db.extensionToken.deleteMany({ where: { userId, id: { notIn: keep.map((k) => k.id) } } });
  return token;
}

export async function revokeExtensionTokens(userId: string): Promise<void> {
  await db.extensionToken.deleteMany({ where: { userId } });
}

export async function userIdForToken(token: string | null): Promise<string | null> {
  if (!token) return null;
  const row = await db.extensionToken.findUnique({ where: { tokenHash: hash(token) } });
  if (!row) return null;
  await db.extensionToken.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } });
  return row.userId;
}
