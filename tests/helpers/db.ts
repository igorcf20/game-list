import { db } from '@/lib/db';

export async function resetDb() {
  await db.openIdNonce.deleteMany();
  await db.extensionToken.deleteMany();
  await db.libraryEntry.deleteMany();
  await db.storeGameMatch.deleteMany();
  await db.game.deleteMany();
  await db.steamReview.deleteMany();
  await db.storeSync.deleteMany();
  await db.user.deleteMany();
}

export function makeUser(steamId = '76561197960435530') {
  return db.user.create({ data: { steamId, displayName: 'Teste' } });
}
