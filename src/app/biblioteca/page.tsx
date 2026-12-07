import Link from 'next/link';
import type { Store, StoreSync } from '@prisma/client';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/session';
import { countByStatus, countByStore, filterGames, genreCounts, parseSort, sortGames } from '@/lib/library/query';
import { loadLibrary } from '@/lib/library/load';
import { LibraryControls } from './library-controls';
import { STORES, parseStore } from '@/lib/library/stores';
import { getMessages } from '@/i18n/server';
import type { Messages } from '@/i18n/messages';
import { StoreLogo, storeLabel } from '@/components/store-logo';
import { AppHeader } from '@/components/app-header';
import { SyncButton } from './sync-button';
import { DeleteAccountButton } from './delete-account';
import { LibraryGrid } from './library-grid';
import { storeStatus, type StoreStatus } from '@/lib/library/status';
import { parseStatusFilter, statusFilterSlug } from '@/lib/library/play-status';
import { appUrl } from '@/lib/env';
import { ProfilePanel, type DiscordNotice } from './profile-panel';
import { visibilityOf } from '@/lib/library/public-profile';

type Search = { q?: string; loja?: string; ordem?: string; genero?: string; filtro?: string; status?: string; discord?: string };

export default async function LibraryPage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requireUser();
  const { t, locale } = await getMessages();
  const { q, loja, ordem, genero, filtro, status: statusParam, discord } = await searchParams;
  const discordNotice = (['ok', 'erro', 'em-uso', 'indisponivel'] as const).find((d) => d === discord) ?? null;
  const status = parseStatusFilter(statusParam);
  const sort = parseSort(ordem);
  const multiStore = filtro === 'varias-lojas';
  const store = parseStore(loja);

  const [all, syncs] = await Promise.all([loadLibrary(user.id), db.storeSync.findMany({ where: { userId: user.id } })]);
  const counts = countByStore(all);
  const genres = genreCounts(all);
  const genre = genero && genres.some((g) => g.genre === genero) ? genero : null;
  const games = sortGames(filterGames(all, { query: q, store, genre: genre ?? undefined, multiStore, status: status ?? undefined }), sort);
  const statusCounts = countByStatus(all);
  const multiStoreCount = all.filter((g) => g.stores.length > 1).length;
  const steamSync = syncs.find((s) => s.store === 'STEAM');
  const dateFmt = new Intl.DateTimeFormat(locale === 'pt' ? 'pt-BR' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' });

  const href = (s?: Store) => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (s) p.set('loja', s.toLowerCase());
    if (ordem && sort !== 'nome') p.set('ordem', sort);
    if (genre) p.set('genero', genre);
    if (multiStore) p.set('filtro', 'varias-lojas');
    if (status) p.set('status', statusFilterSlug(status));
    const qs = p.toString();
    return qs ? `/biblioteca?${qs}` : '/biblioteca';
  };

  return (
    <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-x-10 px-5 sm:px-8 lg:grid-cols-[240px_minmax(0,1fr)]">
      <AppHeader t={t} locale={locale} userName={user.displayName} current="/biblioteca" />

      <aside className="min-w-0 lg:sticky lg:top-6 lg:self-start">
        <h2 className="mb-2 text-sm font-semibold text-dust">{t.storesHeading}</h2>
        <nav className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
          <StoreLink href={href()} active={!store} label={t.allGames} count={all.length} />
          {STORES.map((s) => (
            <StoreLink
              key={s}
              href={href(s)}
              active={store === s}
              label={storeLabel(s)}
              count={counts[s]}
              logo={<StoreLogo store={s} size={22} />}
              status={storeStatus(s, syncs.find((x) => x.store === s), t, (d) => dateFmt.format(d))}
            />
          ))}
        </nav>
        <div className="mt-4 hidden space-y-3 lg:block">
          <SyncButton label={t.syncSteam} busyLabel={t.syncing} errorLabel={t.syncFailed} />
          <Link href="/extensao" className="block text-sm text-dust underline decoration-seam underline-offset-4 hover:text-chalk">
            {t.connectExtension}
          </Link>
        </div>
        <ProfilePanel
          key={`side:${user.publicSlug}:${user.showHours}:${user.discordUsername}`}
          t={t}
          base={appUrl()}
          slug={user.publicSlug}
          visibility={visibilityOf(user)}
          discordName={user.discordUsername}
          discordNotice={discordNotice as DiscordNotice | null}
          idPrefix="side"
          className="mt-6 hidden lg:block"
        />
      </aside>

      <main className="min-w-0 pb-16">
        <SyncWarning sync={steamSync} t={t} />

        <form role="search" className="mb-6 flex flex-wrap gap-2">
          {store && <input type="hidden" name="loja" value={store.toLowerCase()} />}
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
          <div className="w-full lg:hidden">
            <SyncButton label={t.syncSteam} busyLabel={t.syncing} errorLabel={t.syncFailed} />
          </div>
        </form>

        <LibraryControls
          t={t}
          locale={locale}
          sort={sort}
          genre={genre}
          multiStore={multiStore}
          genres={genres}
          multiStoreCount={multiStoreCount}
          shown={games.length}
          status={status}
          statusCounts={statusCounts}
        />

        {games.length === 0 ? (
          <p className="py-24 text-center text-dust">{t.noGames}</p>
        ) : (
          <LibraryGrid
            key={`${store ?? 'all'}:${q ?? ''}:${sort}:${genre ?? ''}:${multiStore}:${status ?? ''}`}
            visibleKeys={games.length === all.length && sort === 'nome' ? null : games.map((g) => g.key)}
            all={all}
            t={t}
            locale={locale}
          />
        )}

        <footer className="mt-20 border-t border-seam pt-6">
          <ProfilePanel
          key={`foot:${user.publicSlug}:${user.showHours}:${user.discordUsername}`}
          t={t}
          base={appUrl()}
          slug={user.publicSlug}
          visibility={visibilityOf(user)}
          discordName={user.discordUsername}
          discordNotice={discordNotice as DiscordNotice | null}
          idPrefix="foot"
          className="mb-6 lg:hidden"
        />
          <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
            <DeleteAccountButton label={t.deleteAccount} confirmText={t.deleteConfirm} failedText={t.deleteFailed} />
            <Link href="/privacidade" className="text-sm text-dust underline decoration-seam underline-offset-4 hover:text-chalk">
              {t.privacy}
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}

function StoreLink({
  href,
  active,
  label,
  count,
  logo,
  status,
}: {
  href: string;
  active: boolean;
  label: string;
  count: number;
  logo?: React.ReactNode;
  status?: StoreStatus;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`flex min-w-max items-center gap-3 rounded-xl px-3 py-2 transition lg:min-w-0 ${
        active ? 'bg-plank-hi text-chalk' : 'text-dust hover:bg-plank hover:text-chalk'
      }`}
    >
      {logo ?? (
        <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden className="shrink-0">
          <rect x="1" y="1" width="9" height="9" rx="2.5" fill="currentColor" opacity="0.9" />
          <rect x="12" y="1" width="9" height="9" rx="2.5" fill="currentColor" opacity="0.55" />
          <rect x="1" y="12" width="9" height="9" rx="2.5" fill="currentColor" opacity="0.55" />
          <rect x="12" y="12" width="9" height="9" rx="2.5" fill="currentColor" opacity="0.3" />
        </svg>
      )}
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{label}</span>
        {status && (
          <span
            className={`hidden truncate text-xs lg:block ${
              status.tone === 'warn' ? 'text-warn-fg' : status.tone === 'action' ? 'text-glow' : 'text-dust'
            }`}
          >
            {status.text}
          </span>
        )}
      </span>
      <span className="tabular-nums text-sm">{count}</span>
    </Link>
  );
}

function SyncWarning({ sync, t }: { sync: StoreSync | undefined; t: Messages }) {
  if (sync?.status !== 'PRIVATE' && sync?.status !== 'ERROR') return null;
  return (
    <p role="alert" className="mb-6 flex items-start gap-3 rounded-xl bg-warn-bg px-4 py-3 text-sm text-warn-fg">
      <StoreLogo store="STEAM" size={20} />
      <span>{sync.status === 'PRIVATE' ? t.steamPrivate : t.steamError}</span>
    </p>
  );
}
