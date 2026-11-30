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

/** Confirma a resposta da Steam com check_authentication. Retorna o SteamID64 ou null. */
export async function verifySteamAssertion(
  params: URLSearchParams,
  fetchFn: typeof fetch,
): Promise<string | null> {
  if (params.get('openid.mode') !== 'id_res') return null;
  const match = CLAIMED_ID.exec(params.get('openid.claimed_id') ?? '');
  if (!match) return null;

  const body = new URLSearchParams(params);
  body.set('openid.mode', 'check_authentication');
  try {
    const res = await fetchFn(STEAM_OPENID, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!res.ok) return null;
    const text = await res.text();
    return text.split('\n').some((line) => line.trim() === 'is_valid:true') ? match[1] : null;
  } catch {
    return null;
  }
}
