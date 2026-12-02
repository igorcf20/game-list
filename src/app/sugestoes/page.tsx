import type { Metadata } from 'next';
import Link from 'next/link';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/session';
import { getMessages } from '@/i18n/server';
import type { Messages } from '@/i18n/messages';
import type { Locale } from '@/i18n/locale';
import { genreLabel } from '@/i18n/genres';
import { loadLibrary } from '@/lib/library/load';
import { buildSuggestions, candidateIds, type Reason } from '@/lib/suggestions/engine';
import { AppHeader } from '@/components/app-header';
import { StoreLogo, storeLabel } from '@/components/store-logo';
import { Cover } from '@/app/biblioteca/game-card';
import { scoreTone } from '@/lib/library/score';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return { title: `${t.navSuggestions} · ${t.appName}` };
}

export default async function SuggestionsPage() {
  const user = await requireUser();
  const { t, locale } = await getMessages();
  const library = await loadLibrary(user.id);
  const ids = candidateIds(library);
  const catalog = ids.length ? await db.game.findMany({ where: { id: { in: ids } } }) : [];
  const s = buildSuggestions(library, catalog);
  const nf = new Intl.NumberFormat(locale === 'pt' ? 'pt-BR' : 'en-US');
  const totalHours = Math.round(library.reduce((sum, g) => sum + (g.playtimeMinutes ?? 0), 0) / 60);

  return (
    <div className="mx-auto max-w-7xl px-5 pb-20 sm:px-8">
      <AppHeader t={t} locale={locale} userName={user.displayName} current="/sugestoes" />

      <section className="mt-6 max-w-3xl">
        <h1 className="text-4xl font-bold tracking-tight [font-stretch:85%] sm:text-5xl">{t.sugTitle}</h1>
        {library.length === 0 ? (
          <p className="mt-4 text-lg text-dust">{t.sugEmpty}</p>
        ) : (
          <>
            <p className="mt-4 text-lg text-dust">
              {(s.hasPlaytime ? t.sugIntroPlaytime : t.sugIntroLibrary)
                .replace('{hours}', nf.format(totalHours))
                .replace('{n}', nf.format(library.length))}
            </p>
            {s.topGenres.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-sm text-dust">{t.sugYouPlay}</span>
                {s.topGenres.map((g) => (
                  <span key={g} className="rounded-lg bg-glow/15 px-2.5 py-1 text-sm font-medium text-chalk ring-1 ring-glow/30">
                    {genreLabel(g, locale)}
                  </span>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      {s.favorites.length > 0 && (
        <Section title={t.sugFavorites}>
          <ul className="-mx-5 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 sm:mx-0 sm:scroll-px-0 sm:px-0">
            {s.favorites.map((f, i) => (
              <li key={f.game.key} className="shelve w-36 shrink-0 snap-start sm:w-40" style={{ '--i': i } as React.CSSProperties}>
                <Link href={`/biblioteca?q=${encodeURIComponent(f.game.title)}`} className="group block">
                  <div className="relative aspect-[2/3] overflow-hidden rounded-[10px] bg-plank ring-1 ring-seam transition group-hover:-translate-y-1 group-hover:ring-glow/60">
                    <Cover title={f.game.title} coverUrl={f.game.coverUrl} />
                    <span className="absolute top-2 right-2 rounded-lg bg-shelf/85 px-2 py-0.5 text-sm font-bold tabular-nums shadow-md shadow-black/50 ring-1 ring-white/10 backdrop-blur-sm">
                      {t.sugHours.replace('{n}', nf.format(f.hours))}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-1 text-sm font-medium">{f.game.title}</p>
                  {f.recentHours > 0 && <p className="text-xs text-glow">{t.sugRecent.replace('{n}', nf.format(f.recentHours))}</p>}
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {s.playing.length > 0 && (
        <Section title={t.sugPlaying} help={t.sugPlayingHelp}>
          <ul className="-mx-5 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 sm:mx-0 sm:scroll-px-0 sm:px-0">
            {s.playing.map((g, i) => (
              <li key={g.key} className="shelve w-36 shrink-0 snap-start sm:w-40" style={{ '--i': i } as React.CSSProperties}>
                <Link href={`/biblioteca?q=${encodeURIComponent(g.title)}`} className="group block">
                  <div className="relative aspect-[2/3] overflow-hidden rounded-[10px] bg-plank ring-1 ring-seam transition group-hover:-translate-y-1 group-hover:ring-glow/60">
                    <Cover title={g.title} coverUrl={g.coverUrl} />
                  </div>
                  <p className="mt-2 line-clamp-1 text-sm font-medium">{g.title}</p>
                  {(g.playtimeRecent ?? 0) >= 60 && (
                    <p className="text-xs text-glow">{t.sugRecent.replace('{n}', nf.format(Math.round(g.playtimeRecent! / 60)))}</p>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {library.length > 0 && (
        <Section title={s.hasPlaytime ? t.sugBacklog : t.sugBacklogNoPlaytime} help={t.sugBacklogHelp}>
          {s.backlog.length === 0 ? (
            <p className="text-dust">{t.sugBacklogEmpty}</p>
          ) : (
            <Grid>
              {s.backlog.map((b, i) => (
                <SuggestionCard
                  key={b.game.key}
                  index={i}
                  title={b.game.title}
                  coverUrl={b.game.coverUrl}
                  critic={b.game.details.criticRating}
                  reason={reasonText(b.reason, t, locale)}
                  badges={b.game.stores.map((st) => (
                    <StoreLogo key={st} store={st} size={22} className="shadow-md shadow-black/50" />
                  ))}
                  actions={
                    <>
                      {b.game.entries.slice(0, 1).map((e) => (
                        <a key={e.id} href={e.url} target="_blank" rel="noopener noreferrer" className={primaryBtn}>
                          {e.direct ? t.openInStore : t.searchInStore}
                        </a>
                      ))}
                      <Link href={`/biblioteca?q=${encodeURIComponent(b.game.title)}`} className={quietLink}>
                        {t.seeInLibrary}
                      </Link>
                    </>
                  }
                />
              ))}
            </Grid>
          )}
        </Section>
      )}

      {library.length > 0 && (
        <Section title={t.sugDiscover} help={t.sugDiscoverHelp}>
          {s.discover.length === 0 ? (
            <p className="max-w-2xl text-dust">{t.sugDiscoverEmpty}</p>
          ) : (
            <Grid>
              {s.discover.map((d, i) => (
                <SuggestionCard
                  key={d.id}
                  index={i}
                  title={d.title}
                  coverUrl={d.coverUrl}
                  critic={d.criticRating}
                  reason={reasonText(d.reason, t, locale)}
                  sub={d.year ? String(d.year) : undefined}
                  actions={
                    d.links.length > 0 ? (
                      d.links.map((l) => (
                        <a
                          key={l.store}
                          href={l.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${t.openInStore}: ${storeLabel(l.store)}`}
                          title={storeLabel(l.store)}
                          className="rounded-lg transition hover:-translate-y-0.5"
                        >
                          <StoreLogo store={l.store} size={30} />
                        </a>
                      ))
                    ) : (
                      <a href={d.searchUrl} target="_blank" rel="noopener noreferrer" className={secondaryBtn}>
                        {t.searchSteam}
                      </a>
                    )
                  }
                />
              ))}
            </Grid>
          )}
        </Section>
      )}
    </div>
  );
}

const primaryBtn = 'rounded-lg bg-glow px-3 py-1.5 text-sm font-semibold text-shelf transition hover:brightness-110';
const secondaryBtn = 'rounded-lg bg-plank-hi px-3 py-1.5 text-sm font-medium transition hover:bg-seam';
const quietLink = 'text-sm text-dust underline decoration-seam underline-offset-4 hover:text-chalk';

function reasonText(r: Reason, t: Messages, locale: Locale): string {
  switch (r.kind) {
    case 'genre':
      return t.reasonGenre.replace('{genre}', genreLabel(r.genre, locale));
    case 'similar':
      return t.reasonSimilar.replace('{title}', r.to);
    case 'quality':
      return t.reasonQuality.replace('{n}', String(r.score));
    case 'library':
      return t.reasonLibrary;
    case 'want':
      return t.reasonWant;
  }
}

function Section({ title, help, children }: { title: string; help?: string; children: React.ReactNode }) {
  return (
    <section className="mt-14">
      <h2 className="text-2xl font-bold tracking-tight [font-stretch:90%]">{title}</h2>
      {help && <p className="mt-1 mb-5 text-sm text-dust">{help}</p>}
      {!help && <div className="mb-5" />}
      {children}
    </section>
  );
}

function Grid({ children }: { children: React.ReactNode }) {
  return <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">{children}</ul>;
}

function SuggestionCard({
  index,
  title,
  coverUrl,
  critic,
  reason,
  sub,
  badges,
  actions,
}: {
  index: number;
  title: string;
  coverUrl: string | null;
  critic: number | null;
  reason: string;
  sub?: string;
  badges?: React.ReactNode;
  actions: React.ReactNode;
}) {
  return (
    <li className="shelve flex gap-4 rounded-2xl bg-plank p-3 ring-1 ring-seam" style={{ '--i': index } as React.CSSProperties}>
      <div className="relative aspect-[2/3] w-24 shrink-0 overflow-hidden rounded-lg ring-1 ring-seam">
        <Cover title={title} coverUrl={coverUrl} />
        {badges && <div className="absolute top-1.5 left-1.5 flex gap-1">{badges}</div>}
      </div>
      <div className="flex min-w-0 flex-1 flex-col py-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 leading-snug font-semibold">{title}</h3>
          {critic !== null && <span className={`shrink-0 text-lg font-bold tabular-nums ${scoreTone(critic)}`}>{critic}</span>}
        </div>
        {sub && <p className="text-xs text-dust">{sub}</p>}
        <p className="mt-1.5 text-sm text-dust">{reason}</p>
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">{actions}</div>
      </div>
    </li>
  );
}
