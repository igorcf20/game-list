import type { StoreSync } from '@prisma/client';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/session';
import { filterGames, unifyEntries } from '@/lib/library/query';
import { STORES, STORE_LABEL, parseStore } from '@/lib/library/stores';
import { getMessages } from '@/i18n/server';
import { SyncButton } from './sync-button';
import { DeleteAccountButton } from './delete-account';

type Search = { q?: string; loja?: string };

export default async function LibraryPage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requireUser();
  const { t, locale } = await getMessages();
  const { q, loja } = await searchParams;
  const store = parseStore(loja);

  const [entries, syncs] = await Promise.all([
    db.libraryEntry.findMany({ where: { userId: user.id } }),
    db.storeSync.findMany({ where: { userId: user.id } }),
  ]);
  const all = unifyEntries(entries);
  const games = filterGames(all, { query: q, store });
  const steamSync = syncs.find((s) => s.store === 'STEAM');
  const dateFmt = new Intl.DateTimeFormat(locale === 'pt' ? 'pt-BR' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16">
      <header className="flex flex-wrap items-center justify-between gap-4 py-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t.appName}</h1>
          <p className="text-sm text-muted">
            {user.displayName} · {all.length} {t.gamesCount}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <SyncButton label={t.syncSteam} busyLabel={t.syncing} errorLabel={t.syncFailed} />
          <form action="/api/auth/logout" method="post">
            <button className="rounded-md px-3 py-2 text-sm text-muted hover:text-foreground">{t.signOut}</button>
          </form>
        </div>
      </header>

      <SyncStatusBar sync={steamSync} t={t} format={(d) => dateFmt.format(d)} />

      <form className="my-6 flex flex-wrap gap-2" role="search">
        <input
          name="q"
          defaultValue={q}
          placeholder={t.searchPlaceholder}
          aria-label={t.searchPlaceholder}
          className="min-w-0 flex-1 rounded-md border border-line bg-surface px-3 py-2"
        />
        <select
          name="loja"
          defaultValue={store?.toLowerCase() ?? ''}
          aria-label={t.allStores}
          className="rounded-md border border-line bg-surface px-3 py-2"
        >
          <option value="">{t.allStores}</option>
          {STORES.map((s) => (
            <option key={s} value={s.toLowerCase()}>
              {STORE_LABEL[s]}
            </option>
          ))}
        </select>
        <button className="rounded-md bg-foreground px-4 py-2 text-background">{t.searchButton}</button>
      </form>

      {games.length === 0 ? (
        <p className="py-16 text-center text-muted">{t.noGames}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {games.map((g) => (
            <li key={g.key} className="overflow-hidden rounded-lg border border-line bg-surface">
              <div className="aspect-[2/3] bg-line">
                {g.coverUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={g.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
                )}
              </div>
              <div className="space-y-2 p-2">
                <p className="line-clamp-2 text-sm font-medium leading-snug">{g.title}</p>
                <div className="flex flex-wrap gap-1">
                  {g.stores.map((s) => (
                    <span key={s} className="rounded bg-background px-1.5 py-0.5 text-[11px] font-medium text-muted">
                      {STORE_LABEL[s]}
                    </span>
                  ))}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <footer className="mt-16 border-t border-line pt-6">
        <DeleteAccountButton label={t.deleteAccount} confirmText={t.deleteConfirm} />
      </footer>
    </main>
  );
}

function SyncStatusBar({
  sync,
  t,
  format,
}: {
  sync: StoreSync | undefined;
  t: Awaited<ReturnType<typeof getMessages>>['t'];
  format: (d: Date) => string;
}) {
  return (
    <section className="space-y-2">
      <p className="text-sm text-muted">
        <span className="font-medium text-foreground">Steam</span> ·{' '}
        {sync ? `${t.syncedAt} ${format(sync.lastSyncedAt)}` : t.neverSynced}
      </p>
      {sync?.status === 'PRIVATE' && (
        <p role="alert" className="rounded-md bg-warn-bg px-3 py-2 text-sm text-warn-fg">
          {t.steamPrivate}
        </p>
      )}
      {sync?.status === 'ERROR' && (
        <p role="alert" className="rounded-md bg-warn-bg px-3 py-2 text-sm text-warn-fg">
          {t.steamError}
        </p>
      )}
    </section>
  );
}
