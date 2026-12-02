'use client';

import type { PlayStatus, Store } from '@prisma/client';
import { useState } from 'react';
import { StoreLogo } from '@/components/store-logo';
import { scoreTone } from '@/lib/library/score';

export { scoreTone };

export function Cover({ title, coverUrl, className = '' }: { title: string; coverUrl: string | null; className?: string }) {
  const [broken, setBroken] = useState(false);
  return coverUrl && !broken ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={coverUrl} alt="" loading="lazy" onError={() => setBroken(true)} className={`h-full w-full object-cover ${className}`} />
  ) : (
    <div className="grid h-full place-items-center bg-gradient-to-b from-plank-hi to-plank" aria-hidden>
      <span className="text-7xl font-bold text-seam [font-stretch:75%]">{title.trim().charAt(0).toUpperCase()}</span>
    </div>
  );
}

export function GameCard({
  title,
  coverUrl,
  stores,
  index,
  criticRating,
  criticLabel,
  status,
  statusLabel,
  userScore = null,
  userScoreLabel = '',
  onOpen,
}: {
  title: string;
  coverUrl: string | null;
  stores: Store[];
  index: number;
  criticRating: number | null;
  criticLabel: string;
  status?: PlayStatus | null;
  statusLabel?: string;
  userScore?: number | null;
  userScoreLabel?: string;
  onOpen: () => void;
}) {
  return (
    <li className="shelve" style={{ '--i': index } as React.CSSProperties}>
      <button
        type="button"
        onClick={onOpen}
        onContextMenu={(e) => {
          // Clique direito abre o mesmo painel do jogo, em vez do menu do navegador.
          e.preventDefault();
          onOpen();
        }}
        aria-haspopup="dialog"
        className="group block w-full rounded-[10px] text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-glow"
      >
        <div className="relative aspect-[2/3] overflow-hidden rounded-[10px] bg-plank ring-1 ring-seam transition duration-300 ease-out group-hover:-translate-y-1 group-hover:shadow-[0_18px_40px_-18px_rgba(169,155,255,0.55)] group-hover:ring-glow/60">
          <Cover title={title} coverUrl={coverUrl} className="transition duration-500 group-hover:scale-[1.03]" />
          {/* Onde o jogo está: logos das lojas no canto superior esquerdo da capa. */}
          <div className="absolute top-2 left-2 flex gap-1">
            {stores.map((s) => (
              <StoreLogo key={s} store={s} size={24} className="shadow-md shadow-black/50" />
            ))}
          </div>
          {criticRating !== null && (
            <span
              aria-label={criticLabel}
              title={criticLabel}
              className={`absolute top-2 right-2 grid h-7 min-w-7 place-items-center rounded-lg bg-shelf/85 px-1.5 text-sm font-bold tabular-nums shadow-md shadow-black/50 ring-1 ring-white/10 backdrop-blur-sm ${scoreTone(criticRating)}`}
            >
              {criticRating}
            </span>
          )}
          {status && statusLabel && (
            <span className="absolute bottom-2 left-2 inline-flex items-center gap-1.5 rounded-md bg-shelf/85 px-2 py-0.5 text-xs font-semibold shadow-md shadow-black/50 ring-1 ring-white/10 backdrop-blur-sm">
              <StatusDot status={status} />
              {statusLabel}
            </span>
          )}
          {userScore !== null && (
            <span
              aria-label={userScoreLabel}
              title={userScoreLabel}
              className={`absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-shelf/85 px-1.5 py-0.5 text-xs font-bold tabular-nums shadow-md shadow-black/50 ring-1 ring-white/10 backdrop-blur-sm ${scoreTone(userScore * 10)}`}
            >
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
                <path d="M5 .8l1.25 2.6 2.85.38-2.08 1.98.52 2.82L5 7.2 2.46 8.58l.52-2.82L.9 3.78l2.85-.38z" fill="currentColor" />
              </svg>
              {userScore}
            </span>
          )}
        </div>
        <p className="mt-2 line-clamp-2 text-sm leading-snug font-medium">{title}</p>
      </button>
    </li>
  );
}


const DOT: Record<PlayStatus, string> = {
  WANT: 'bg-dust',
  PLAYING: 'bg-good',
  FINISHED: 'bg-glow',
  ABANDONED: 'bg-bad',
};

export function StatusDot({ status }: { status: PlayStatus }) {
  return <span aria-hidden className={`inline-block size-2 shrink-0 rounded-full ${DOT[status]}`} />;
}
