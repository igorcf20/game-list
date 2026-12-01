import Link from 'next/link';
import type { Store, StoreSync } from '@prisma/client';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/session';
import { countByStore, filterGames, unifyEntries } from '@/lib/library/query';
import { STORES, parseStore } from '@/lib/library/stores';
import { getMessages } from '@/i18n/server';
import type { Messages } from '@/i18n/messages';
import { StoreLogo, storeLabel } from '@/components/store-logo';
import { LanguageSwitch } from '@/app/language-switch';
import { SyncButton } from './sync-button';
import { DeleteAccountButton } from './delete-account';
import { LibraryGrid } from './library-grid';
import { storeStatus, type StoreStatus } from '@/lib/library/status';

type Search = { q?: string; loja?: string };

export default async function LibraryPage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requireUser();
  const { t, locale } = await getMessages();
  const { q, loja } = await searchParams;
  const store = parseStore(loja);

  const [entries, syncs] = await Promise.all([
    db.libraryEntry.findMany({ where: { userId: user.id }, include: { game: true } }),
    db.storeSync.findMany({ where: { userId: user.id } }),
  ]);
  const steamIds = entries.flatMap((e) => (e.store === 'STEAM' ? [e.storeGameId] : []));
  const reviews = steamIds.length ? await db.steamReview.findMany({ where: { appId: { in: steamIds } } }) : [];
  const all = unifyEntries(entries, new Map(reviews.map((r) => [r.appId, r])));
  const counts = countByStore(all);
  const games = filterGames(all, { query: q, store });
  const steamSync = syncs.find((s) => s.store === 'STEAM');
  const dateFmt = new Intl.DateTimeFormat(locale === 'pt' ? 'pt-BR' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' });

  const href = (s?: Store) => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (s) p.set('loja', s.toLowerCase());
    const qs = p.toString();
    return qs ? `/biblioteca?${qs}` : '/biblioteca';
  };

  return (
    <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-x-10 px-5 sm:px-8 lg:grid-cols-[240px_minmax(0,1fr)]">
      <header className="col-span-full flex flex-wrap items-center justify-between gap-4 py-6">
        <Link href="/biblioteca" className="text-2xl font-bold tracking-tight [font-stretch:85%]">
          {t.appName}
        </Link>
        <div className="flex items-center gap-3">
          <LanguageSwitch current={locale} />
          <span className="hidden text-sm text-dust sm:inline">{user.displayName}</span>
          <form action="/api/auth/logout" method="post">
            <button className="rounded-lg px-3 py-2 text-sm text-dust transition hover:bg-plank hover:text-chalk">
              {t.signOut}
            </button>
          </form>
        </div>
      </header>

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
      </aside>

      <main className="min-w-0 pb-16">
        <SyncWarning sync={steamSync} t={t} />

        <form role="search" className="mb-6 flex flex-wrap gap-2">
          {store && <input type="hidden" name="loja" value={store.toLowerCase()} />}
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

        {games.length === 0 ? (
          <p className="py-24 text-center text-dust">{t.noGames}</p>
        ) : (
          <LibraryGrid key={`${store ?? 'all'}:${q ?? ''}`} visibleKeys={games.length === all.length ? null : games.map((g) => g.key)} all={all} t={t} locale={locale} />
        )}

        <footer className="mt-20 border-t border-seam pt-6">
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
