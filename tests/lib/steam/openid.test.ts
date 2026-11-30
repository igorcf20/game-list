import { buildSteamLoginUrl, verifySteamAssertion } from '@/lib/steam/openid';

const STEAM_ID = '76561197960435530';

function assertion(claimedId = `https://steamcommunity.com/openid/id/${STEAM_ID}`) {
  return new URLSearchParams({
    'openid.ns': 'http://specs.openid.net/auth/2.0',
    'openid.mode': 'id_res',
    'openid.op_endpoint': 'https://steamcommunity.com/openid/login',
    'openid.claimed_id': claimedId,
    'openid.identity': claimedId,
    'openid.return_to': 'https://app/api/auth/steam/callback',
    'openid.response_nonce': '2026-11-30T00:00:00Zabc',
    'openid.assoc_handle': '1234567890',
    'openid.signed': 'signed,op_endpoint,claimed_id,identity,return_to,response_nonce,assoc_handle',
    'openid.sig': 'sig=',
  });
}

const reply = (body: string) => vi.fn().mockResolvedValue(new Response(body));

test('URL de login aponta para a Steam com identifier_select', () => {
  const url = new URL(buildSteamLoginUrl('https://app/api/auth/steam/callback', 'https://app'));
  expect(url.origin + url.pathname).toBe('https://steamcommunity.com/openid/login');
  expect(url.searchParams.get('openid.mode')).toBe('checkid_setup');
  expect(url.searchParams.get('openid.claimed_id')).toBe('http://specs.openid.net/auth/2.0/identifier_select');
  expect(url.searchParams.get('openid.identity')).toBe('http://specs.openid.net/auth/2.0/identifier_select');
  expect(url.searchParams.get('openid.return_to')).toBe('https://app/api/auth/steam/callback');
  expect(url.searchParams.get('openid.realm')).toBe('https://app');
});

test('aceita asserção válida e devolve o SteamID', async () => {
  const fetchFn = reply('ns:http://specs.openid.net/auth/2.0\nis_valid:true\n');
  expect(await verifySteamAssertion(assertion(), fetchFn)).toBe(STEAM_ID);
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe('https://steamcommunity.com/openid/login');
  expect(init.method).toBe('POST');
  expect(init.body.toString()).toContain('openid.mode=check_authentication');
  expect(init.body.toString()).toContain('openid.sig=sig%3D');
});

test('recusa is_valid:false', async () => {
  const fetchFn = reply('ns:http://specs.openid.net/auth/2.0\nis_valid:false\n');
  expect(await verifySteamAssertion(assertion(), fetchFn)).toBeNull();
});

test('recusa claimed_id de outro domínio sem chamar a Steam', async () => {
  const fetchFn = reply('is_valid:true\n');
  expect(await verifySteamAssertion(assertion(`https://evil.example/openid/id/${STEAM_ID}`), fetchFn)).toBeNull();
  expect(fetchFn).not.toHaveBeenCalled();
});

test('recusa quando o modo não é id_res', async () => {
  const p = assertion();
  p.set('openid.mode', 'cancel');
  const fetchFn = reply('is_valid:true\n');
  expect(await verifySteamAssertion(p, fetchFn)).toBeNull();
  expect(fetchFn).not.toHaveBeenCalled();
});

test('erro de rede na verificação recusa o login', async () => {
  const fetchFn = vi.fn().mockRejectedValue(new Error('offline'));
  expect(await verifySteamAssertion(assertion(), fetchFn)).toBeNull();
});
