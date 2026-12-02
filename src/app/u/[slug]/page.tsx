import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getMessages } from '@/i18n/server';
import { LanguageSwitch } from '@/app/language-switch';
import { LibraryGrid } from '@/app/biblioteca/library-grid';
import { LibraryControls } from '@/app/biblioteca/library-controls';
import { StoreLogo } from '@/components/store-logo';
import { loadLibrary } from '@/lib/library/load';
import { publicProfileUser } from '@/lib/library/public-profile';
import { countByStatus, countByStore, filterGames, genreCounts, parseSort, sortGames, type UnifiedGame } from '@/lib/library/query';
import { parseStatusFilter, statusFilterSlug } from '@/lib/library/play-status';
import { STORES } from '@/lib/library/stores';

type Params = { params: Promise<{ slug: string }>; searchParams: Promise<{ q?: string; ordem?: string; genero?: string; filtro?: string; status?: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { t } = await getMessages();
  const user = await publicProfileUser((await params).slug);
  return {
    title: user ? `${t.publicHeading.replace('{name}', user.displayName)} · ${t.appName}` : t.appName,
    // Só quem recebeu o link chega aqui; buscadores ficam de fora.
    robots: { index: false, follow: false },
  };
}

/** O que a página pública manda para o navegador: sem horas jogadas. */
function publicView(g: UnifiedGame): UnifiedGame {
  return { ...g, playtimeMinutes: null, playtimeRecent: null };
}

export default async function PublicLibraryPage({ params, searchParams }: Params) {
  const user = await publicProfileUser((await params).slug);
  if (!user) notFound();
  const { t, locale } = await getMessages();
  const { q, ordem, genero, filtro, status: statusParam } = await searchParams;
  const sort = parseSort(ordem);
  const multiStore = filtro === 'varias-lojas';
  const status = parseStatusFilter(statusParam);

  const all = (await loadLibrary(user.id)).map(publicView);
  const genres = genreCounts(all);
  const genre = genero && genres.some((g) => g.genre === genero) ? genero : null;
  const games = sortGames(filterGames(all, { query: q, genre: genre ?? undefined, multiStore, status: status ?? undefined }), sort);
  const counts = countByStore(all);
  const storesUsed = STORES.filter((s) => counts[s] > 0);
  const nf = new Intl.NumberFormat(locale === 'pt' ? 'pt-BR' : 'en-US');

  return (
    <div className="mx-auto max-w-7xl px-5 pb-20 sm:px-8">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-6">
        <Link href="/" className="text-2xl font-bold tracking-tight [font-stretch:85%]">
          {t.appName}
        </Link>
        <div className="flex items-center gap-3">
          <LanguageSwitch current={locale} />
          <Link href="/" className="rounded-lg bg-glow px-3 py-2 text-sm font-semibold text-shelf transition hover:brightness-110">
            {t.publicCta}
          </Link>
        </div>
      </header>

      <section className="mt-4 mb-8 flex items-center gap-4">
        {user.avatarUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.avatarUrl} alt="" className="size-16 rounded-2xl ring-1 ring-seam" />
        )}
        <div className="min-w-0">
          <h1 className="text-3xl font-bold tracking-tight [font-stretch:85%] sm:text-4xl">{t.publicHeading.replace('{name}', user.displayName)}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-dust">
            {t.publicSummary.replace('{n}', nf.format(all.length)).replace('{stores}', nf.format(storesUsed.length))}
            <span className="flex gap-1">
              {storesUsed.map((s) => (
                <StoreLogo key={s} store={s} size={20} />
              ))}
            </span>
          </p>
        </div>
      </section>

      <form role="search" className="mb-6 flex flex-wrap gap-2">
        {sort !== 'nome' && <input type="hidden" name="ordem" value={sort} />}
        {genre && <input type="hidden" name="genero" value={genre} />}
        {multiStore && <input type="hidden" name="filtro" value="varias-lojas" />}
        {status && <input type="hidden" name="status" value={statusFilterSlug(status)} />}
        <input
          name="q"
          type="search"
          defaultValue={q}
          placeholder={t.searchPlaceholder}
          aria-label={t.searchPlaceholder}
          className="min-w-0 flex-1 rounded-xl border border-seam bg-plank px-4 py-3 text-chalk placeholder:text-dust focus:border-glow focus:outline-none"
        />
        <button className="rounded-xl bg-plank-hi px-5 font-medium transition hover:bg-seam">{t.searchButton}</button>
      </form>

      <LibraryControls
        t={t}
        locale={locale}
        sort={sort}
        genre={genre}
        multiStore={multiStore}
        genres={genres}
        multiStoreCount={all.filter((g) => g.stores.length > 1).length}
        shown={games.length}
        status={status}
        statusCounts={countByStatus(all)}
        showExport={false}
      />

      {games.length === 0 ? (
        <p className="py-24 text-center text-dust">{t.noGames}</p>
      ) : (
        <LibraryGrid
          key={`${q ?? ''}:${sort}:${genre ?? ''}:${multiStore}:${status ?? ''}`}
          visibleKeys={games.length === all.length && sort === 'nome' ? null : games.map((g) => g.key)}
          all={all}
          t={t}
          locale={locale}
          readOnly
        />
      )}
    </div>
  );
}
