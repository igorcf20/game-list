import type { Store, StoreSync } from '@prisma/client';
import type { Messages } from '@/i18n/messages';
import { STORE_LABEL } from '@/lib/library/stores';

export type StoreStatus = { text: string; tone: 'quiet' | 'warn' | 'action' };

/** Linha curta de status de uma loja na barra lateral. */
export function storeStatus(
  store: Store,
  sync: StoreSync | undefined,
  t: Messages,
  format: (d: Date) => string,
): StoreStatus {
  if (!sync) return store === 'STEAM' ? { text: t.neverSynced, tone: 'quiet' } : { text: t.viaExtension, tone: 'action' };
  switch (sync.status) {
    case 'OK':
      return { text: sync.lastSyncedAt ? `${t.syncedAt} ${format(sync.lastSyncedAt)}` : t.neverSynced, tone: 'quiet' };
    case 'LOGGED_OUT':
      return { text: t.storeLoggedOut.replace('{store}', STORE_LABEL[store]), tone: 'warn' };
    case 'PRIVATE':
      return { text: t.steamPrivateShort, tone: 'warn' };
    case 'ERROR':
      return { text: t.storeError, tone: 'warn' };
  }
}
