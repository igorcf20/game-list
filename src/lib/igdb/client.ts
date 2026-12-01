/** Cliente mínimo da IGDB (https://api-docs.igdb.com). Login via Twitch (client credentials). */

const TOKEN_URL = 'https://id.twitch.tv/oauth2/token';
const API_URL = 'https://api.igdb.com/v4';
const TIMEOUT_MS = 10_000;
// Limite da IGDB: 4 pedidos por segundo.
const MIN_GAP_MS = 260;

export type IgdbCreds = { clientId: string; clientSecret: string };

export function igdbCredsFromEnv(): IgdbCreds | null {
  const clientId = process.env.TWITCH_CLIENT_ID;
  const clientSecret = process.env.TWITCH_CLIENT_SECRET;
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

export class IgdbClient {
  private token: { value: string; expiresAt: number } | null = null;
  private lastCall = -Infinity;

  constructor(
    private creds: IgdbCreds,
    private fetchFn: typeof fetch = fetch,
    private clock: () => number = Date.now,
    private sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
  ) {}

  private async accessToken(): Promise<string> {
    if (this.token && this.token.expiresAt > this.clock() + 60_000) return this.token.value;
    const url = `${TOKEN_URL}?${new URLSearchParams({
      client_id: this.creds.clientId,
      client_secret: this.creds.clientSecret,
      grant_type: 'client_credentials',
    })}`;
    const res = await this.fetchFn(url, { method: 'POST', signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`twitch token ${res.status}`);
    const body = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!body.access_token) throw new Error('twitch token sem access_token');
    this.token = { value: body.access_token, expiresAt: this.clock() + (body.expires_in ?? 3600) * 1000 };
    return this.token.value;
  }

  /** Envia uma consulta Apicalypse e devolve o JSON. Um pedido por vez, no ritmo permitido. */
  async query<T>(endpoint: string, body: string): Promise<T> {
    const wait = this.lastCall + MIN_GAP_MS - this.clock();
    if (wait > 0) await this.sleep(wait);
    this.lastCall = this.clock();

    const send = async () =>
      this.fetchFn(`${API_URL}/${endpoint}`, {
        method: 'POST',
        headers: { 'Client-ID': this.creds.clientId, Authorization: `Bearer ${await this.accessToken()}`, Accept: 'application/json' },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    let res = await send();
    if (res.status === 401) {
      // Token revogado ou vencido antes da hora: pega outro uma vez.
      this.token = null;
      res = await send();
    }
    if (!res.ok) throw new Error(`igdb ${endpoint} ${res.status}`);
    return (await res.json()) as T;
  }
}

/** Escapa texto para dentro de aspas numa consulta Apicalypse. */
export function apicalypseString(s: string): string {
  return `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

export function igdbCoverUrl(imageId: string | undefined | null): string | null {
  return imageId && /^[a-z0-9]+$/i.test(imageId)
    ? `https://images.igdb.com/igdb/image/upload/t_cover_big_2x/${imageId}.jpg`
    : null;
}
