const STEAM_OPENID = 'https://steamcommunity.com/openid/login';
const OPENID_NS = 'http://specs.openid.net/auth/2.0';
const IDENTIFIER_SELECT = 'http://specs.openid.net/auth/2.0/identifier_select';
const CLAIMED_ID = /^https:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/;

export function buildSteamLoginUrl(returnTo: string, realm: string): string {
  const params = new URLSearchParams({
    'openid.ns': OPENID_NS,
    'openid.mode': 'checkid_setup',
    'openid.return_to': returnTo,
    'openid.realm': realm,
    'openid.identity': IDENTIFIER_SELECT,
    'openid.claimed_id': IDENTIFIER_SELECT,
  });
  return `${STEAM_OPENID}?${params}`;
}

const REQUIRED_SIGNED = ['op_endpoint', 'claimed_id', 'identity', 'return_to', 'response_nonce'];
const MAX_NONCE_AGE_MS = 5 * 60_000;
export const STEAM_TIMEOUT_MS = 10_000;

function nonceTime(nonce: string): number {
  const m = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z)/.exec(nonce);
  return m ? Date.parse(m[1]) : NaN;
}

/**
 * Confirma a resposta da Steam. Antes de perguntar à Steam, exige que a resposta
 * tenha sido emitida para este site (return_to), pela Steam (op_endpoint), assinada
 * sobre os campos que importam e recente. O nonce deve ser consumido pelo chamador
 * (consumeNonce) para impedir reuso. Retorna o SteamID64 ou null.
 */
export async function verifySteamAssertion(
  params: URLSearchParams,
  fetchFn: typeof fetch,
  opts: { returnTo: string; now?: Date },
): Promise<string | null> {
  if (params.get('openid.mode') !== 'id_res') return null;
  const claimedId = params.get('openid.claimed_id') ?? '';
  const match = CLAIMED_ID.exec(claimedId);
  if (!match) return null;
  if (params.get('openid.identity') !== claimedId) return null;
  if (params.get('openid.op_endpoint') !== STEAM_OPENID) return null;
  if (params.get('openid.return_to') !== opts.returnTo) return null;
  const signed = (params.get('openid.signed') ?? '').split(',');
  if (!REQUIRED_SIGNED.every((f) => signed.includes(f))) return null;
  const issued = nonceTime(params.get('openid.response_nonce') ?? '');
  const now = (opts.now ?? new Date()).getTime();
  if (!Number.isFinite(issued) || Math.abs(now - issued) > MAX_NONCE_AGE_MS) return null;

  const body = new URLSearchParams(params);
  body.set('openid.mode', 'check_authentication');
  try {
    const res = await fetchFn(STEAM_OPENID, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(STEAM_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const text = await res.text();
    return text.split('\n').some((line) => line.trim() === 'is_valid:true') ? match[1] : null;
  } catch {
    return null;
  }
}
