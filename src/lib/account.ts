import { db } from '@/lib/db';

/** Apaga o usuário; entradas e status de sincronização caem junto (onDelete: Cascade). */
export async function deleteAccount(userId: string): Promise<void> {
  await db.user.delete({ where: { id: userId } });
}
