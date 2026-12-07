'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { UnifiedGame } from '@/lib/library/query';
import type { GroupingAction } from '@/lib/library/grouping';
import type { Messages } from '@/i18n/messages';
import { StoreLogo, storeLabel } from '@/components/store-logo';
import { normalizeTitle } from '@/lib/titles';
import { Cover, GameCard, StatusDot, scoreTone } from './game-card';
import type { PlayStatus } from '@prisma/client';
import { PLAY_STATUSES } from '@/lib/library/play-status';
import type { Locale } from '@/i18n/locale';
import { genreLabel } from '@/i18n/genres';
import { steamRatingKey } from '@/lib/steam/rating';
import { metacriticSearch } from '@/lib/library/links';
import { rankingKey } from '@/lib/ranking/community';
import { groupGames, setScore, setStatus } from './actions';

// Bibliotecas grandes (milhares de jogos) entram aos poucos para a página abrir rápido.
const PAGE_SIZE = 120;

/**
 * visibleKeys: cards que passam no filtro (null = todos). A lista inteira vem uma vez só, para a busca de "Juntar".
 * readOnly: perfil público, sem juntar/separar nem mudar status.
 */
export function LibraryGrid({
  visibleKeys,
  all,
  t,
  locale,
  readOnly = false,
}: {
  visibleKeys: string[] | null;
  all: UnifiedGame[];
  t: Messages;
  locale: Locale;
  readOnly?: boolean;
}) {
  const games = useMemo(() => {
    if (!visibleKeys) return all;
    // Mantém a ordem pedida (nome, nota, ano...).
    const byKey = new Map(all.map((g) => [g.key, g]));
    return visibleKeys.flatMap((k) => byKey.get(k) ?? []);
  }, [visibleKeys, all]);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE_SIZE);
  const sentinel = useRef<HTMLDivElement>(null);
  const remaining = games.length - shown;

  useEffect(() => {
    const el = sentinel.current;
    if (!el || remaining <= 0) return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && setShown((n) => n + PAGE_SIZE), { rootMargin: '600px' });
    io.observe(el);
    return () => io.disconnect();
  }, [remaining]);
  const open = openKey ? all.find((g) => g.key === openKey) ?? null : null;

  return (
    <>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
        {games.slice(0, shown).map((g, i) => (
          <GameCard
            key={g.key}
            title={g.title}
            coverUrl={g.coverUrl}
            stores={g.stores}
            index={i % PAGE_SIZE}
            criticRating={g.details.criticRating}
            criticLabel={g.details.criticRating === null ? '' : t.criticBadge.replace('{n}', String(g.details.criticRating))}
            status={g.status}
            userScore={g.userScore}
            userScoreLabel={g.userScore === null ? '' : (readOnly ? `${t.ownerScore}: ${g.userScore}` : t.myScoreBadge.replace('{n}', String(g.userScore)))}
            statusLabel={g.status ? t[`status_${g.status}`] : undefined}
            onOpen={() => setOpenKey(g.key)}
          />
        ))}
      </ul>
      {remaining > 0 && (
        <div ref={sentinel} className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={() => setShown((n) => n + PAGE_SIZE)}
            className="rounded-xl bg-plank-hi px-5 py-2.5 text-sm font-medium transition hover:bg-seam"
          >
            {t.showMore.replace('{n}', String(Math.min(remaining, PAGE_SIZE)))}
          </button>
        </div>
      )}
      {open && <GameDialog game={open} all={all} t={t} locale={locale} readOnly={readOnly} onClose={() => setOpenKey(null)} />}
    </>
  );
}

function GameDialog({
  game,
  all,
  t,
  locale,
  readOnly,
  onClose,
}: {
  game: UnifiedGame;
  all: UnifiedGame[];
  t: Messages;
  locale: Locale;
  readOnly: boolean;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const compact = useMemo(() => new Intl.NumberFormat(locale === 'pt' ? 'pt-BR' : 'en-US', { notation: 'compact' }), [locale]);

  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);

  const candidates = useMemo(() => {
    const q = normalizeTitle(query);
    if (!q) return [];
    return all
      .filter((g) => g.key !== game.key && (normalizeTitle(g.title).includes(q) || g.entries.some((e) => normalizeTitle(e.title).includes(q))))
      .slice(0, 6);
  }, [all, game.key, query]);

  const run = (action: GroupingAction, entryIds: string[]) =>
    start(async () => {
      setFailed(false);
      const res = await groupGames(action, entryIds);
      if (!res.ok) return setFailed(true);
      onClose();
      router.refresh();
    });
  const ids = game.entries.map((e) => e.id);
  // Status aparece na hora; se o servidor recusar, volta ao que era.
  const [status, setLocalStatus] = useState<PlayStatus | null>(game.status);
  const [statusFailed, setStatusFailed] = useState(false);
  const chooseStatus = (next: PlayStatus | null) => {
    const before = status;
    setLocalStatus(next);
    setStatusFailed(false);
    start(async () => {
      const res = await setStatus(ids, next);
      if (!res.ok) {
        setLocalStatus(before);
        setStatusFailed(true);
        return;
      }
      router.refresh();
    });
  };
  const [score, setLocalScore] = useState<number | null>(game.userScore);
  const [scoreFailed, setScoreFailed] = useState(false);
  const chooseScore = (next: number | null) => {
    const before = score;
    setLocalScore(next);
    setScoreFailed(false);
    start(async () => {
      const res = await setScore(ids, next);
      if (!res.ok) {
        setLocalScore(before);
        setScoreFailed(true);
        return;
      }
      router.refresh();
    });
  };
  const hours = game.playtimeMinutes !== null && game.playtimeMinutes >= 60 ? Math.round(game.playtimeMinutes / 60) : null;
  const d = game.details;
  const steamKey = d.steam ? steamRatingKey(d.steam.positive, d.steam.total) : null;
  const steamPct = d.steam ? Math.round((d.steam.positive / d.steam.total) * 100) : null;
  const fill = (s: string, n: number) => s.replace('{n}', compact.format(n));

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="game-dialog-title"
      className="pop m-auto max-h-[min(100dvh-2rem,52rem)] w-[min(100%-2rem,40rem)] overflow-y-auto rounded-2xl bg-plank p-0 text-chalk ring-1 ring-seam backdrop:bg-shelf/80 backdrop:backdrop-blur-sm"
    >
      <div className="flex gap-5 p-5 sm:p-6">
        <div className="aspect-[2/3] w-24 shrink-0 self-start overflow-hidden rounded-lg ring-1 ring-seam sm:w-32">
          <Cover title={game.title} coverUrl={game.coverUrl} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h2 id="game-dialog-title" className="text-2xl leading-tight font-bold [font-stretch:88%]">
              {game.title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="-mt-1 -mr-1 shrink-0 rounded-lg p-1.5 text-dust transition hover:bg-plank-hi hover:text-chalk"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
                <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          {d.year && <p className="mt-1 text-sm text-dust">{t.released.replace('{year}', String(d.year))}</p>}
          {d.genres.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {d.genres.map((g) => (
                <li key={g} className="rounded-md bg-plank-hi px-2 py-0.5 text-xs text-dust">
                  {genreLabel(g, locale)}
                </li>
              ))}
            </ul>
          )}
          {hours !== null && <p className="mt-3 text-sm text-dust">{t.playedHours.replace('{n}', compact.format(hours))}</p>}
          {readOnly && score !== null && (
            <p className="mt-3 text-sm text-dust">
              {t.ownerScore}: <span className={`text-lg font-bold tabular-nums ${scoreTone(score * 10)}`}>{score}</span>/10
            </p>
          )}
          {readOnly && status && (
            <p className="mt-3 inline-flex items-center gap-2 text-sm font-medium">
              <StatusDot status={status} />
              {t[`status_${status}`]}
            </p>
          )}
        </div>
      </div>

      {!readOnly && (
        <section aria-labelledby="status-heading" className="px-5 pb-5 sm:px-6">
          <h3 id="status-heading" className="text-sm font-semibold">
            {t.statusHeading}
          </h3>
          <div role="group" aria-labelledby="status-heading" className="mt-3 flex flex-wrap gap-2">
            {PLAY_STATUSES.map((st) => (
              <button
                key={st}
                type="button"
                aria-pressed={status === st}
                onClick={() => chooseStatus(status === st ? null : st)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-sm transition ${
                  status === st ? 'border-glow bg-glow/15 font-semibold text-chalk' : 'border-seam text-dust hover:border-dust hover:text-chalk'
                }`}
              >
                <StatusDot status={st} />
                {t[`status_${st}`]}
              </button>
            ))}
          </div>
          {statusFailed && (
            <p role="alert" className="mt-2 text-sm text-warn-fg">
              {t.statusFailed}
            </p>
          )}
        </section>
      )}

      {!readOnly && (
        <section aria-labelledby="score-heading" className="px-5 pb-5 sm:px-6">
          <h3 id="score-heading" className="text-sm font-semibold">
            {t.myScoreHeading}
          </h3>
          <p className="text-xs text-dust">{t.myScoreHelp}</p>
          <div role="group" aria-labelledby="score-heading" className="mt-3 grid grid-cols-10 gap-1">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
              const on = score !== null && n <= score;
              return (
                <button
                  key={n}
                  type="button"
                  aria-pressed={score === n}
                  aria-label={t.myScoreBadge.replace('{n}', String(n))}
                  onClick={() => chooseScore(score === n ? null : n)}
                  className={`h-9 rounded-lg text-sm font-bold tabular-nums transition ${
                    on ? `bg-plank-hi ring-1 ring-current ${scoreTone(score! * 10)}` : 'bg-shelf/50 text-dust ring-1 ring-seam hover:text-chalk hover:ring-dust'
                  }`}
                >
                  {n}
                </button>
              );
            })}
          </div>
          {scoreFailed && (
            <p role="alert" className="mt-2 text-sm text-warn-fg">
              {t.scoreFailed}
            </p>
          )}
        </section>
      )}

      <section aria-labelledby="ratings-heading" className="px-5 pb-5 sm:px-6">
        <h3 id="ratings-heading" className="text-sm font-semibold">
          {t.ratingsHeading}
        </h3>
        {d.criticRating === null && d.userRating === null && !d.steam ? (
          <p className="mt-2 text-sm text-dust">{t.noRatings}</p>
        ) : (
          <dl className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-2">
            {d.criticRating !== null && (
              <Score label={t.criticScore} value={d.criticRating} unit="/100" note={d.criticCount ? `${fill(t.criticCount, d.criticCount)} · ${t.viaIgdb}` : t.viaIgdb} />
            )}
            {d.userRating !== null && (
              <Score label={t.playerScore} value={d.userRating} unit="/100" note={d.userCount ? `${fill(t.userCount, d.userCount)} · ${t.viaIgdb}` : t.viaIgdb} />
            )}
            {d.steam && steamPct !== null && (
              <Score
                label="Steam"
                value={steamPct}
                unit="%"
                note={`${steamKey ? t[`steam_${steamKey}`] + ' · ' : ''}${fill(t.steamCount, d.steam.total)}`}
              />
            )}
          </dl>
        )}
        <a
          href={metacriticSearch(game.title)}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 text-sm text-dust underline decoration-seam underline-offset-4 hover:text-chalk"
        >
          {t.metacritic}
          <ExternalIcon />
        </a>
        <a
          href={`/ranking/horas/${encodeURIComponent(rankingKey(game.igdbId, game.title))}`}
          className="mt-3 ml-5 inline-flex items-center text-sm text-dust underline decoration-seam underline-offset-4 hover:text-chalk"
        >
          {t.hoursSeeBoard}
        </a>
      </section>

      <section aria-labelledby="owned-heading" className="border-t border-seam px-5 py-5 sm:px-6">
        <h3 id="owned-heading" className="text-sm font-semibold">
          {t.ownedIn}
        </h3>
        <ul className="mt-3 space-y-2">
          {game.entries.map((e) => (
            <li key={e.id} className="flex items-center gap-3 rounded-xl bg-shelf/50 px-3 py-2.5">
              <StoreLogo store={e.store} size={28} />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{storeLabel(e.store)}</span>
                {normalizeTitle(e.title) !== normalizeTitle(game.title) && <span className="block truncate text-xs text-dust">{e.title}</span>}
              </span>
              <a
                href={e.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                  e.direct ? 'bg-glow text-shelf hover:brightness-110' : 'bg-plank-hi text-chalk hover:bg-seam'
                }`}
              >
                {e.direct ? t.openInStore : t.searchInStore}
                <ExternalIcon />
              </a>
            </li>
          ))}
        </ul>
        {game.manual && !readOnly && <p className="mt-3 text-xs text-dust">{t.manualNote}</p>}
      </section>

      {!readOnly && (
        <details className="group border-t border-seam bg-shelf/40" open={failed || undefined}>
          <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-sm font-semibold sm:px-6 [&::-webkit-details-marker]:hidden">
            {t.organize}
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden className="text-dust transition group-open:rotate-180">
              <path d="M3 5l4 4 4-4" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </summary>
          <div className="space-y-4 px-5 pb-5 sm:px-6">
            <div>
              <label htmlFor="merge-search" className="text-sm font-medium">
                {t.mergeWith}
              </label>
              <p className="text-xs text-dust">{t.mergeHelp}</p>
              <input
                id="merge-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.mergeSearch}
                className="mt-2 w-full rounded-xl border border-seam bg-plank px-3 py-2.5 text-sm placeholder:text-dust focus:border-glow focus:outline-none"
              />
              {query.trim() && (
                <ul className="mt-2 space-y-1">
                  {candidates.length === 0 && <li className="py-2 text-sm text-dust">{t.mergeNone}</li>}
                  {candidates.map((c) => (
                    <li key={c.key} className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-plank">
                      <div className="aspect-[2/3] w-7 shrink-0 overflow-hidden rounded ring-1 ring-seam">
                        <Cover title={c.title} coverUrl={c.coverUrl} />
                      </div>
                      <span className="min-w-0 flex-1 truncate text-sm">{c.title}</span>
                      <span className="flex gap-1">
                        {c.stores.map((s) => (
                          <StoreLogo key={s} store={s} size={18} />
                        ))}
                      </span>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => run('merge', [...ids, ...c.entries.map((e) => e.id)])}
                        className="rounded-lg bg-glow px-3 py-1.5 text-sm font-semibold text-shelf transition hover:brightness-110 disabled:opacity-50"
                      >
                        {t.mergeButton}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {(game.entries.length > 1 || game.manual) && (
              <div className="flex flex-wrap gap-2">
                {game.entries.length > 1 && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => run('split', ids)}
                    title={t.splitHelp}
                    className="rounded-xl bg-plank-hi px-4 py-2 text-sm font-medium transition hover:bg-seam disabled:opacity-50"
                  >
                    {t.splitGame}
                  </button>
                )}
                {game.manual && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => run('reset', ids)}
                    className="rounded-xl px-4 py-2 text-sm text-dust underline decoration-seam underline-offset-4 transition hover:text-chalk disabled:opacity-50"
                  >
                    {t.resetGrouping}
                  </button>
                )}
              </div>
            )}
            {failed && (
              <p role="alert" className="text-sm text-warn-fg">
                {t.actionFailed}
              </p>
            )}
          </div>
        </details>
      )}
    </dialog>
  );
}

function Score({ label, value, unit, note }: { label: string; value: number; unit: string; note: string }) {
  return (
    <div className="rounded-xl bg-shelf/50 px-3.5 py-3 ring-1 ring-seam">
      <dt className="text-xs text-dust">{label}</dt>
      <dd className="mt-0.5">
        <span className={`text-3xl font-bold tabular-nums [font-stretch:85%] ${scoreTone(value)}`}>{value}</span>
        <span className="ml-0.5 text-sm text-dust">{unit}</span>
        <span className="mt-1 block text-xs leading-snug text-dust">{note}</span>
      </dd>
    </div>
  );
}

function ExternalIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
      <path d="M4.5 2.5h-2v7h7v-2M7 1.5h3.5V5M10.5 1.5 5.5 6.5" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
