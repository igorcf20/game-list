import { BodyTooLarge, isSameOrigin, readBodyLimited } from '@/lib/http/guards';
import { appUrl } from '@/lib/env';

const site = 'https://biblioteca.example';
const h = (init: Record<string, string>) => new Headers(init);

test('aceita pedido do próprio site', () => {
  expect(isSameOrigin(h({ origin: site }), site)).toBe(true);
  expect(isSameOrigin(h({ 'sec-fetch-site': 'same-origin' }), site)).toBe(true);
});

test('recusa outro site ou pedido sem origem', () => {
  expect(isSameOrigin(h({ origin: 'https://malicioso.example' }), site)).toBe(false);
  expect(isSameOrigin(h({ 'sec-fetch-site': 'cross-site' }), site)).toBe(false);
  expect(isSameOrigin(h({}), site)).toBe(false);
});

test('corpo dentro do limite é lido', async () => {
  expect(await readBodyLimited(new Request('http://x', { method: 'POST', body: 'olá' }), 10)).toBe('olá');
});

test('corpo acima do limite é recusado mesmo sem Content-Length', async () => {
  const stream = new ReadableStream({
    start(c) {
      for (let i = 0; i < 5; i++) c.enqueue(new Uint8Array(100));
      c.close();
    },
  });
  const req = new Request('http://x', { method: 'POST', body: stream, duplex: 'half' } as RequestInit);
  await expect(readBodyLimited(req, 250)).rejects.toBeInstanceOf(BodyTooLarge);
});

test('Content-Length grande é recusado antes de ler', async () => {
  const req = new Request('http://x', { method: 'POST', body: 'x', headers: { 'content-length': '999999' } });
  await expect(readBodyLimited(req, 10)).rejects.toBeInstanceOf(BodyTooLarge);
});

describe('appUrl', () => {
  test('usa APP_URL sem barra final', () => {
    expect(appUrl({ APP_URL: 'https://a.example/', NODE_ENV: 'production' } as never)).toBe('https://a.example');
  });
  test('na Vercel cai no domínio de produção', () => {
    expect(appUrl({ VERCEL_PROJECT_PRODUCTION_URL: 'game-list.vercel.app', NODE_ENV: 'production' } as never)).toBe(
      'https://game-list.vercel.app',
    );
  });
  test('produção sem endereço falha alto', () => {
    expect(() => appUrl({ NODE_ENV: 'production' } as never)).toThrow('APP_URL');
  });
  test('desenvolvimento usa localhost', () => {
    expect(appUrl({ NODE_ENV: 'development' } as never)).toBe('http://localhost:3000');
  });
});
