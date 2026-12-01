// Mesmo formato que o site aceita em POST /api/import/<loja>.
// storeUrl: página do jogo na loja, quando a loja informa (o site confere o domínio).
export type StoreGame = { id: string; title: string; coverUrl: string | null; storeUrl?: string };

export type StoreLibraryResult =
  | { status: 'OK'; games: StoreGame[] }
  | { status: 'LOGGED_OUT' }
  | { status: 'ERROR'; error: string };

export const MAX_PAGES = 200;

/** Resposta de login: 401/403, redirecionamento ou HTML no lugar de JSON. */
export function looksLoggedOut(res: Response): boolean {
  if (res.status === 401 || res.status === 403) return true;
  if (res.redirected) return true;
  const type = res.headers.get('content-type') ?? '';
  return res.ok && !type.includes('json');
}

export function errorResult(err: unknown): StoreLibraryResult {
  return { status: 'ERROR', error: err instanceof Error ? err.message : String(err) };
}

export function uniqueById(games: StoreGame[]): StoreGame[] {
  const seen = new Map<string, StoreGame>();
  for (const g of games) if (!seen.has(g.id)) seen.set(g.id, g);
  return [...seen.values()];
}
