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
import { countByStatus, countByStore, filterGames, genreCounts, parseSort, sortGames } from '@/lib/library/query';
import { Cover } from '@/app/biblioteca/game-card';
import { scoreTone } from '@/lib/library/score';
import { DiscordMark } from '@/components/discord-mark';
import { discordProfileUrl } from '@/lib/discord';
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

export default async function PublicLibraryPage({ params, searchParams }: Params) {
  const user = await publicProfileUser((await params).slug);
  if (!user) notFound();
  const { t, locale } = await getMessages();
  const { q, ordem, genero, filtro, status: statusParam } = await searchParams;
  const sort = parseSort(ordem === 'horas' && !user.showHours ? undefined : ordem);
  const multiStore = filtro === 'varias-lojas';
  const status = parseStatusFilter(statusParam);

  // Sem permissão para mostrar horas, elas nem saem do servidor (o painel do jogo roda no navegador).
  const library = await loadLibrary(user.id);
  const all = user.showHours ? library : library.map((g) => ({ ...g, playtimeMinutes: null, playtimeRecent: null }));
  const genres = genreCounts(all);
  const genre = genero && genres.some((g) => g.genre === genero) ? genero : null;
  const games = sortGames(filterGames(all, { query: q, genre: genre ?? undefined, multiStore, status: status ?? undefined }), sort);
  const counts = countByStore(all);
  const storesUsed = STORES.filter((s) => counts[s] > 0);
  const nf = new Intl.NumberFormat(locale === 'pt' ? 'pt-BR' : 'en-US');
  const totalHours = Math.round(all.reduce((sum, g) => sum + (g.playtimeMinutes ?? 0), 0) / 60);
  const rated = all
    .filter((g) => g.userScore !== null)
    .sort((a, b) => b.userScore! - a.userScore! || (b.playtimeMinutes ?? 0) - (a.playtimeMinutes ?? 0) || a.title.localeCompare(b.title));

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
          {user.discordId && user.discordUsername && (
            <a
              href={discordProfileUrl(user.discordId)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-2 rounded-lg bg-[#5865F2]/15 px-2.5 py-1 text-sm font-medium text-chalk ring-1 ring-[#5865F2]/40 transition hover:bg-[#5865F2]/25"
            >
              {user.discordAvatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.discordAvatar} alt="" className="size-5 rounded-full" />
              ) : (
                <DiscordMark size={16} className="text-[#8c95f5]" />
              )}
              {t.discordOnProfile.replace('{name}', user.discordUsername)}
            </a>
          )}
          <p className="mt-1 text-sm text-dust">
            {[totalHours > 0 ? t.publicHours.replace('{n}', nf.format(totalHours)) : null, t.publicRatedCount.replace('{n}', nf.format(rated.length))]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      </section>

      <section aria-labelledby="ratings-heading" className="mb-14">
        <h2 id="ratings-heading" className="mb-4 text-2xl font-bold tracking-tight [font-stretch:90%]">
          {t.publicRatings}
        </h2>
        {rated.length === 0 ? (
          <p className="text-dust">{t.publicNoRatings}</p>
        ) : (
          <ul className="-mx-5 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 sm:mx-0 sm:scroll-px-0 sm:px-0">
            {rated.slice(0, 30).map((g) => {
              const hours = g.playtimeMinutes === null ? null : Math.round(g.playtimeMinutes / 60);
              return (
                <li key={g.key} className="w-36 shrink-0 snap-start sm:w-40">
                  <div className="relative aspect-[2/3] overflow-hidden rounded-[10px] bg-plank ring-1 ring-seam">
                    <Cover title={g.title} coverUrl={g.coverUrl} />
                    <span
                      className={`absolute top-2 right-2 rounded-lg bg-shelf/85 px-2 py-0.5 text-lg font-bold tabular-nums shadow-md shadow-black/50 ring-1 ring-white/10 backdrop-blur-sm ${scoreTone(g.userScore! * 10)}`}
                    >
                      {g.userScore}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-1 text-sm font-medium">{g.title}</p>
                  <p className="text-xs text-dust">{!user.showHours ? null : hours === null ? t.ratingNoHours : hours < 1 ? t.ratingUnderHour : t.ratingHours.replace('{n}', nf.format(hours))}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <h2 className="mb-4 text-2xl font-bold tracking-tight [font-stretch:90%]">{t.publicLibrary}</h2>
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
        hideHoursSort={!user.showHours}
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
