'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { UnifiedGame } from '@/lib/library/query';
import type { GroupingAction } from '@/lib/library/grouping';
import type { Messages } from '@/i18n/messages';
import { StoreLogo, storeLabel } from '@/components/store-logo';
import { normalizeTitle } from '@/lib/titles';
import { Cover, GameCard } from './game-card';
import { groupGames } from './actions';

// Bibliotecas grandes (milhares de jogos) entram aos poucos para a página abrir rápido.
const PAGE_SIZE = 120;

/** visibleKeys: cards que passam no filtro (null = todos). A lista inteira vem uma vez só, para a busca de "Juntar". */
export function LibraryGrid({ visibleKeys, all, t }: { visibleKeys: string[] | null; all: UnifiedGame[]; t: Messages }) {
  const games = useMemo(() => {
    if (!visibleKeys) return all;
    const keep = new Set(visibleKeys);
    return all.filter((g) => keep.has(g.key));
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
      {open && <GameDialog game={open} all={all} t={t} onClose={() => setOpenKey(null)} />}
    </>
  );
}

function GameDialog({ game, all, t, onClose }: { game: UnifiedGame; all: UnifiedGame[]; t: Messages; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');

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

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="game-dialog-title"
      className="pop m-auto w-[min(100%-2rem,34rem)] rounded-2xl bg-plank p-0 text-chalk ring-1 ring-seam backdrop:bg-shelf/80 backdrop:backdrop-blur-sm"
    >
      <div className="flex gap-5 p-5 sm:p-6">
        <div className="aspect-[2/3] w-24 shrink-0 overflow-hidden rounded-lg ring-1 ring-seam sm:w-28">
          <Cover title={game.title} coverUrl={game.coverUrl} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h2 id="game-dialog-title" className="text-xl leading-tight font-bold [font-stretch:90%]">
              {game.title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="-mt-1 -mr-1 rounded-lg p-1.5 text-dust transition hover:bg-plank-hi hover:text-chalk"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
                <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          <h3 className="mt-4 text-sm text-dust">{t.ownedIn}</h3>
          <ul className="mt-2 space-y-2">
            {game.entries.map((e) => (
              <li key={e.id} className="flex items-center gap-2.5 text-sm">
                <StoreLogo store={e.store} size={22} />
                <span className="font-medium">{storeLabel(e.store)}</span>
                {normalizeTitle(e.title) !== normalizeTitle(game.title) && <span className="truncate text-dust">{e.title}</span>}
              </li>
            ))}
          </ul>
          {game.manual && <p className="mt-3 text-xs text-dust">{t.manualNote}</p>}
        </div>
      </div>

      <div className="space-y-4 border-t border-seam bg-shelf/40 p-5 sm:p-6">
        <div>
          <label htmlFor="merge-search" className="text-sm font-semibold">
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
    </dialog>
  );
}
