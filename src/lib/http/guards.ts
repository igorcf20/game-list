import { appUrl } from '@/lib/env';

/**
 * Pedido feito pelo próprio site. Barra outro site de disparar ações com o cookie do usuário
 * (sair, apagar conta, sincronizar). Sem Origin nem Sec-Fetch-Site, recusa.
 */
export function isSameOrigin(headers: Headers, siteUrl: string = appUrl()): boolean {
  const origin = headers.get('origin');
  if (origin) return origin === new URL(siteUrl).origin;
  const site = headers.get('sec-fetch-site');
  return site === 'same-origin' || site === 'none';
}

export class BodyTooLarge extends Error {}

/** Lê o corpo como texto parando em maxBytes, sem confiar só no Content-Length. */
export async function readBodyLimited(req: Request, maxBytes: number): Promise<string> {
  const declared = Number(req.headers.get('content-length'));
  if (declared > maxBytes) throw new BodyTooLarge();
  if (!req.body) return '';
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new BodyTooLarge();
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}
