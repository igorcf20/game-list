import { NextResponse, type NextRequest } from 'next/server';
import { scheduleEnrichment } from '@/lib/igdb/run';
import { userIdForToken } from '@/lib/extension-token';
import { parseImportBody } from '@/lib/import/validate';
import { BodyTooLarge, readBodyLimited } from '@/lib/http/guards';
import { syncStoreLibrary } from '@/lib/sync/store-sync';

// 20.000 jogos com título de 300 caracteres e capa cabem folgados em 10 MB.
const MAX_BODY_BYTES = 10 * 1024 * 1024;

export const maxDuration = 60;

export async function POST(req: NextRequest, { params }: { params: Promise<{ store: string }> }) {
  const auth = req.headers.get('authorization');
  const userId = await userIdForToken(auth?.startsWith('Bearer ') ? auth.slice(7) : null);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  let body: unknown;
  try {
    body = JSON.parse(await readBodyLimited(req, MAX_BODY_BYTES));
  } catch (err) {
    if (err instanceof BodyTooLarge) return NextResponse.json({ error: 'corpo grande demais' }, { status: 413 });
    return NextResponse.json({ error: 'json inválido' }, { status: 400 });
  }
  const parsed = parseImportBody((await params).store, body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const result = await syncStoreLibrary(userId, parsed.store, parsed.result);
  if (result.status === 'OK') scheduleEnrichment();
  return NextResponse.json(result);
}
