import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/session';
import { getLocale } from '@/i18n/server';
import { loadLibrary } from '@/lib/library/load';
import { libraryCsv } from '@/lib/library/csv';

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const locale = await getLocale();
  const csv = libraryCsv(await loadLibrary(user.id), locale);
  const name = locale === 'pt' ? 'minha-biblioteca' : 'my-library';
  return new NextResponse(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${name}-${new Date().toISOString().slice(0, 10)}.csv"`,
      'cache-control': 'private, no-store',
    },
  });
}
