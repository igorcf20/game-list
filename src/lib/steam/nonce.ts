import { Prisma } from '@prisma/client';
import { db } from '@/lib/db';

/** Marca o nonce como usado. Retorna false se ele já tinha sido usado. */
export async function consumeNonce(nonce: string): Promise<boolean> {
  try {
    await db.openIdNonce.create({ data: { nonce } });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') return false;
    throw err;
  }
  // Limpeza: nonces com mais de 1 dia já não passam na checagem de idade.
  await db.openIdNonce.deleteMany({ where: { usedAt: { lt: new Date(Date.now() - 86_400_000) } } });
  return true;
}
