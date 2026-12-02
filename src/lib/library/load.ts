import { db } from '@/lib/db';
import { unifyEntries, type UnifiedGame } from './query';

/** Biblioteca unificada de um usuário, com notas e avaliações da Steam. */
export async function loadLibrary(userId: string): Promise<UnifiedGame[]> {
  const entries = await db.libraryEntry.findMany({ where: { userId }, include: { game: true } });
  const steamIds = entries.flatMap((e) => (e.store === 'STEAM' ? [e.storeGameId] : []));
  const reviews = steamIds.length ? await db.steamReview.findMany({ where: { appId: { in: steamIds } } }) : [];
  return unifyEntries(entries, new Map(reviews.map((r) => [r.appId, r])));
}
