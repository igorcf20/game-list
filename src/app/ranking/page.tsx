import type { Metadata } from 'next';
import Link from 'next/link';
import { db } from '@/lib/db';
import { currentUser } from '@/lib/session';
import { getMessages } from '@/i18n/server';
import type { Messages } from '@/i18n/messages';
import type { Locale } from '@/i18n/locale';
import { genreLabel } from '@/i18n/genres';
import { AppHeader } from '@/components/app-header';
import { LanguageSwitch } from '@/app/language-switch';
import { Cover } from '@/app/biblioteca/game-card';
import { scoreTone } from '@/lib/library/score';
import { buildRanking, scoresOf, type RankedGame } from '@/lib/ranking/community';

export const dynamic = 'force-dynamic';
const TOP = 100;
const NEWCOMERS = 24;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return { title: `${t.rankingTitle} · ${t.appName}`, description: t.rankingIntro };
}

export default async function RankingPage({ searchParams }: { searchParams: Promise<{ genero?: string }> }) {
  const [user, { t, locale }, { genero }] = await Promise.all([currentUser(), getMessages(), searchParams]);
  const scored = await db.libraryEntry.findMany({ where: { userScore: { not: null } }, include: { game: true } });
  const all = buildRanking(scored);

  const genreCount = new Map<string, number>();
  for (const g of all) for (const genre of g.genres) genreCount.set(genre, (genreCount.get(genre) ?? 0) + 1);
  const genres = [...genreCount].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([g]) => g);
  const genre = genero && genreCount.has(genero) ? genero : null;
  const list = genre ? all.filter((g) => g.genres.includes(genre)) : all;
  const ranked = list.filter((g) => g.ranked).slice(0, TOP);
  const newcomers = list.filter((g) => !g.ranked).slice(0, NEWCOMERS);

  // Notas que a própria pessoa deu, para mostrar "Você deu 9" na linha.
  const mine = user ? scoresOf(scored, user.id) : new Map<string, number>();

  const nf = new Intl.NumberFormat(locale === 'pt' ? 'pt-BR' : 'en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  return (
    <div className="mx-auto max-w-5xl px-5 pb-20 sm:px-8">
      {user ? (
        <AppHeader t={t} locale={locale} userName={user.displayName} current="/ranking" />
      ) : (
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-6">
          <Link href="/" className="text-2xl font-bold tracking-tight [font-stretch:85%]">
            {t.appName}
          </Link>
          <div className="flex items-center gap-3">
            <LanguageSwitch current={locale} />
            <a href="/api/auth/steam" className="rounded-lg bg-glow px-3 py-2 text-sm font-semibold text-shelf transition hover:brightness-110">
              {t.rankingSignIn}
            </a>
          </div>
        </header>
      )}

      <section className="mt-6 max-w-3xl">
        <h1 className="text-4xl font-bold tracking-tight [font-stretch:85%] sm:text-5xl">{t.rankingTitle}</h1>
        <p className="mt-4 text-lg text-dust">{t.rankingIntro}</p>
        <details className="mt-4 text-sm text-dust">
          <summary className="cursor-pointer text-chalk underline decoration-seam underline-offset-4">{t.rankingHow}</summary>
          <p className="mt-2 max-w-2xl leading-relaxed">{t.rankingHowBody1}</p>
          <p className="mt-2 max-w-2xl leading-relaxed">{t.rankingHowBody2}</p>
        </details>
      </section>

      {genres.length > 0 && (
        <nav aria-label={t.genreLabel} className="mt-8 flex flex-wrap gap-2">
          <GenreChip href="/ranking" active={!genre} label={t.rankingAllGenres} />
          {genres.map((g) => (
            <GenreChip key={g} href={`/ranking?genero=${encodeURIComponent(g)}`} active={genre === g} label={genreLabel(g, locale)} />
          ))}
        </nav>
      )}

      {all.length === 0 ? (
        <div className="mt-16 rounded-2xl border border-dashed border-seam px-6 py-14 text-center">
          <p className="text-dust">{t.rankingEmpty}</p>
          {user && (
            <Link href="/biblioteca" className="mt-4 inline-block rounded-lg bg-glow px-4 py-2 text-sm font-semibold text-shelf transition hover:brightness-110">
              {t.rankingRateMine}
            </Link>
          )}
        </div>
      ) : (
        <>
          {ranked.length > 0 && (
            <ol className="mt-8 divide-y divide-seam border-y border-seam">
              {ranked.map((g, i) => (
                <Row key={g.key} g={g} position={i + 1} t={t} locale={locale} nf={nf} mine={mine.get(g.key) ?? null} />
              ))}
            </ol>
          )}
          {newcomers.length > 0 && (
            <section className="mt-14">
              <h2 className="text-xl font-bold tracking-tight [font-stretch:90%]">{t.rankingNewcomers}</h2>
              <p className="mt-1 mb-4 text-sm text-dust">{t.rankingNewcomersHelp}</p>
              <ul className="divide-y divide-seam border-y border-seam">
                {newcomers.map((g) => (
                  <Row key={g.key} g={g} position={null} t={t} locale={locale} nf={nf} mine={mine.get(g.key) ?? null} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function GenreChip({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`rounded-lg px-3 py-1.5 text-sm transition ${active ? 'bg-glow/15 font-medium text-chalk ring-1 ring-glow/40' : 'text-dust ring-1 ring-seam hover:text-chalk hover:ring-dust'}`}
    >
      {label}
    </Link>
  );
}

function Row({
  g,
  position,
  t,
  locale,
  nf,
  mine,
}: {
  g: RankedGame;
  position: number | null;
  t: Messages;
  locale: Locale;
  nf: Intl.NumberFormat;
  mine: number | null;
}) {
  const facts = [
    g.year ? String(g.year) : null,
    g.genres.slice(0, 2).map((x) => genreLabel(x, locale)).join(', ') || null,
  ].filter(Boolean);
  return (
    <li className="flex items-center gap-4 py-3 sm:gap-5">
      {position !== null && (
        <span
          className={`w-8 shrink-0 text-right font-bold tabular-nums [font-stretch:80%] sm:w-10 ${position <= 3 ? 'text-3xl text-chalk' : 'text-xl text-dust'}`}
        >
          {position}
        </span>
      )}
      <div className="aspect-[2/3] w-12 shrink-0 overflow-hidden rounded-md ring-1 ring-seam sm:w-14">
        <Cover title={g.title} coverUrl={g.coverUrl} />
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="truncate font-semibold sm:text-lg">{g.title}</h3>
        {facts.length > 0 && <p className="truncate text-sm text-dust">{facts.join(' · ')}</p>}
        <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-dust">
          <span>{g.count === 1 ? t.rankingCountOne : t.rankingCount.replace('{n}', String(g.count))}</span>
          {g.medianHours !== null && <span>{t.rankingHours.replace('{n}', String(g.medianHours))}</span>}
          {g.criticRating !== null && <span>{t.rankingCritic.replace('{n}', String(g.criticRating))}</span>}
          {mine !== null && <span className="text-glow">{t.rankingYou.replace('{n}', String(mine))}</span>}
        </p>
      </div>
      <span className={`shrink-0 text-3xl font-bold tabular-nums [font-stretch:85%] ${scoreTone(g.score * 10)}`}>{nf.format(g.score)}</span>
    </li>
  );
}
