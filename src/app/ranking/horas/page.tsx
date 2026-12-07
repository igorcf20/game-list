import type { Metadata } from 'next';
import Link from 'next/link';
import { db } from '@/lib/db';
import { currentUser } from '@/lib/session';
import { getMessages } from '@/i18n/server';
import { Cover } from '@/app/biblioteca/game-card';
import { normalizeTitle } from '@/lib/titles';
import { HOURS_USER_SELECT, HOURS_WHERE, hoursGames } from '@/lib/ranking/hours';
import { RankingHeader, RankingTabs } from '../ranking-shell';

export const dynamic = 'force-dynamic';
const LIMIT = 60;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return { title: `${t.hoursTitle} · ${t.appName}`, description: t.hoursIntro };
}

export default async function HoursRankingPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const [user, { t, locale }, { q }] = await Promise.all([currentUser(), getMessages(), searchParams]);
  const entries = await db.libraryEntry.findMany({ where: HOURS_WHERE, include: { game: true, user: { select: HOURS_USER_SELECT } } });
  const all = hoursGames(entries);
  const query = q ? normalizeTitle(q) : '';
  const games = (query ? all.filter((g) => normalizeTitle(g.title).includes(query)) : all).slice(0, LIMIT);
  const nf = new Intl.NumberFormat(locale === 'pt' ? 'pt-BR' : 'en-US');

  return (
    <div className="mx-auto max-w-5xl px-5 pb-20 sm:px-8">
      <RankingHeader user={user} t={t} locale={locale} />
      <RankingTabs current="hours" t={t} />

      <section className="mt-8 max-w-3xl">
        <h1 className="text-4xl font-bold tracking-tight [font-stretch:85%] sm:text-5xl">{t.hoursTitle}</h1>
        <p className="mt-4 text-lg text-dust">{t.hoursIntro}</p>
      </section>

      {all.length === 0 ? (
        <p className="mt-12 rounded-2xl border border-dashed border-seam px-6 py-14 text-center text-dust">{t.hoursEmpty}</p>
      ) : (
        <>
          <form role="search" className="mt-8 flex gap-2">
            <input
              name="q"
              type="search"
              defaultValue={q}
              placeholder={t.hoursSearch}
              aria-label={t.hoursSearch}
              className="min-w-0 flex-1 rounded-xl border border-seam bg-plank px-4 py-3 text-chalk placeholder:text-dust focus:border-glow focus:outline-none"
            />
            <button className="rounded-xl bg-plank-hi px-5 font-medium transition hover:bg-seam">{t.searchButton}</button>
          </form>
          {games.length === 0 ? (
            <p className="mt-10 text-dust">{t.hoursNoMatch}</p>
          ) : (
            <ul className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {games.map((g) => (
                <li key={g.key}>
                  <Link
                    href={`/ranking/horas/${encodeURIComponent(g.key)}`}
                    className="flex items-center gap-4 rounded-2xl bg-plank p-3 ring-1 ring-seam transition hover:ring-glow/60"
                  >
                    <div className="aspect-[2/3] w-14 shrink-0 overflow-hidden rounded-md ring-1 ring-seam">
                      <Cover title={g.title} coverUrl={g.coverUrl} />
                    </div>
                    <div className="min-w-0">
                      <h2 className="line-clamp-2 leading-snug font-semibold">{g.title}</h2>
                      <p className="mt-1 text-sm text-dust">{g.players === 1 ? t.hoursPlayersOne : t.hoursPlayers.replace('{n}', nf.format(g.players))}</p>
                      <p className="text-sm text-glow">{t.hoursTop.replace('{n}', nf.format(Math.round(g.topMinutes / 60)))}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {user && !user.showHours && <p className="mt-10 text-sm text-dust">{t.hoursHowToJoin}</p>}
    </div>
  );
}
