import { NextResponse, type NextRequest } from 'next/server';
import { scheduleIgdbMatch } from '@/lib/igdb/run';
import { userIdForToken } from '@/lib/extension-token';
import { parseImportBody } from '@/lib/import/validate';
import { syncStoreLibrary } from '@/lib/sync/store-sync';

export const maxDuration = 60;

export async function POST(req: NextRequest, { params }: { params: Promise<{ store: string }> }) {
  const auth = req.headers.get('authorization');
  const userId = await userIdForToken(auth?.startsWith('Bearer ') ? auth.slice(7) : null);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'json inválido' }, { status: 400 });
  }
  const parsed = parseImportBody((await params).store, body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const result = await syncStoreLibrary(userId, parsed.store, parsed.result);
  if (result.status === 'OK') scheduleIgdbMatch();
  return NextResponse.json(result);
}
