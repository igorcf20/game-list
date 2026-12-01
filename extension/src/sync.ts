import type { StoreLibraryResult } from './readers/types';

export type StoreKey = 'gog' | 'epic' | 'amazon';
export type PostResult = { ok: true; gameCount: number } | { ok: false; status: number };
export type SyncOutcome = { status: StoreLibraryResult['status'] | 'NOT_CONNECTED'; gameCount: number };

/** Lê cada loja em paralelo e envia ao site. Uma loja que falha não atrapalha as outras. */
export async function syncAll(opts: {
  readers: Partial<Record<StoreKey, () => Promise<StoreLibraryResult>>>;
  post: (store: StoreKey, body: StoreLibraryResult) => Promise<PostResult>;
}): Promise<Partial<Record<StoreKey, SyncOutcome>>> {
  const entries = Object.entries(opts.readers) as [StoreKey, () => Promise<StoreLibraryResult>][];
  const outcomes = await Promise.all(
    entries.map(async ([store, read]): Promise<[StoreKey, SyncOutcome]> => {
      let result: StoreLibraryResult;
      try {
        result = await read();
      } catch (err) {
        result = { status: 'ERROR', error: err instanceof Error ? err.message : String(err) };
      }
      try {
        const sent = await opts.post(store, result);
        if (!sent.ok) return [store, { status: sent.status === 401 ? 'NOT_CONNECTED' : 'ERROR', gameCount: 0 }];
        return [store, { status: result.status, gameCount: sent.gameCount }];
      } catch {
        return [store, { status: 'ERROR', gameCount: 0 }];
      }
    }),
  );
  return Object.fromEntries(outcomes);
}
