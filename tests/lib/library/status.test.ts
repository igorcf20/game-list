import type { StoreSync } from '@prisma/client';
import { storeStatus } from '@/lib/library/status';
import { messages } from '@/i18n/messages';

const t = messages.pt;
const fmt = () => '1 de dez.';
const sync = (store: StoreSync['store'], status: StoreSync['status']): StoreSync => ({
  userId: 'u',
  store,
  status,
  lastSyncedAt: new Date(0),
  lastAttemptAt: new Date(0),
  lastError: null,
  gameCount: 0,
});

test('nunca sincronizada: Steam pede sincronizar, outras pedem a extensão', () => {
  expect(storeStatus('STEAM', undefined, t, fmt)).toEqual({ text: t.neverSynced, tone: 'quiet' });
  expect(storeStatus('GOG', undefined, t, fmt)).toEqual({ text: t.viaExtension, tone: 'action' });
});

test('OK mostra a data', () => {
  expect(storeStatus('EPIC', sync('EPIC', 'OK'), t, fmt)).toEqual({ text: `${t.syncedAt} 1 de dez.`, tone: 'quiet' });
});

test('deslogada pede para entrar na loja', () => {
  expect(storeStatus('GOG', sync('GOG', 'LOGGED_OUT'), t, fmt)).toEqual({ text: 'Entre na GOG e sincronize de novo', tone: 'warn' });
});

test('erro e perfil privado viram aviso', () => {
  expect(storeStatus('AMAZON', sync('AMAZON', 'ERROR'), t, fmt).tone).toBe('warn');
  expect(storeStatus('STEAM', sync('STEAM', 'PRIVATE'), t, fmt).tone).toBe('warn');
});
