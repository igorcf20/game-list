import type { Store } from '@prisma/client';
import type { StoreGame, StoreLibraryResult } from '@/lib/sync/store-sync';
import { storeFromUrl } from '@/lib/igdb/game-row';

const IMPORTABLE: Record<string, Store> = { gog: 'GOG', epic: 'EPIC', amazon: 'AMAZON' };
const MAX_GAMES = 20_000;
const MAX_TITLE = 300;
const MAX_ID = 200;
const MAX_ERROR = 500;

type Parsed = { ok: true; store: Store; result: StoreLibraryResult } | { ok: false; error: string };

const fail = (error: string): Parsed => ({ ok: false, error });

function parseGame(store: Store, raw: unknown): StoreGame | null {
  if (!raw || typeof raw !== 'object') return null;
  const { id, title, coverUrl, storeUrl } = raw as Record<string, unknown>;
  if (typeof id !== 'string' || id.length === 0 || id.length > MAX_ID) return null;
  if (typeof title !== 'string' || title.trim().length === 0 || title.length > MAX_TITLE) return null;
  const safeCover = typeof coverUrl === 'string' && /^https:\/\//.test(coverUrl) && coverUrl.length <= 1000 ? coverUrl : null;
  // Link só vale se apontar para a página de jogo da própria loja.
  const safeLink = typeof storeUrl === 'string' && storeUrl.length <= 500 && storeFromUrl(storeUrl) === store ? storeUrl : undefined;
  return { id, title: title.trim(), coverUrl: safeCover, ...(safeLink && { storeUrl: safeLink }) };
}

/** Valida o que a extensão enviou. Nada é gravado se algo estiver errado. */
export function parseImportBody(storeParam: string, body: unknown): Parsed {
  const store = IMPORTABLE[storeParam];
  if (!store) return fail('loja não aceita');
  if (!body || typeof body !== 'object') return fail('corpo inválido');
  const b = body as Record<string, unknown>;

  if (b.status === 'LOGGED_OUT') return { ok: true, store, result: { status: 'LOGGED_OUT' } };
  if (b.status === 'ERROR') {
    const error = typeof b.error === 'string' ? b.error.slice(0, MAX_ERROR) : 'erro';
    return { ok: true, store, result: { status: 'ERROR', error } };
  }
  if (b.status !== 'OK' || !Array.isArray(b.games)) return fail('status inválido');
  if (b.games.length > MAX_GAMES) return fail('jogos demais');

  // Um jogo estranho não pode travar a loja inteira: descarta só ele.
  const games = b.games.map((g) => parseGame(store, g)).filter((g): g is StoreGame => g !== null);
  if (b.games.length > 0 && games.length === 0) return fail('nenhum jogo válido');
  return { ok: true, store, result: { status: 'OK', games } };
}
