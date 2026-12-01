'use client';

import type { Store } from '@prisma/client';
import { useState } from 'react';
import { StoreLogo } from '@/components/store-logo';

export function GameCard({
  title,
  coverUrl,
  stores,
  index,
}: {
  title: string;
  coverUrl: string | null;
  stores: Store[];
  index: number;
}) {
  const [broken, setBroken] = useState(false);
  const showImg = coverUrl && !broken;

  return (
    <li className="shelve group" style={{ '--i': index } as React.CSSProperties}>
      <div className="relative aspect-[2/3] overflow-hidden rounded-[10px] bg-plank ring-1 ring-seam transition duration-300 ease-out group-hover:-translate-y-1 group-hover:shadow-[0_18px_40px_-18px_rgba(169,155,255,0.55)] group-hover:ring-glow/60">
        {showImg ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverUrl}
            alt=""
            loading="lazy"
            onError={() => setBroken(true)}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="grid h-full place-items-center bg-gradient-to-b from-plank-hi to-plank" aria-hidden>
            <span className="text-7xl font-bold text-seam [font-stretch:75%]">{title.trim().charAt(0).toUpperCase()}</span>
          </div>
        )}
        {/* Onde o jogo está: logos das lojas no canto superior esquerdo da capa. */}
        <div className="absolute top-2 left-2 flex gap-1">
          {stores.map((s) => (
            <StoreLogo key={s} store={s} size={24} className="shadow-md shadow-black/50" />
          ))}
        </div>
      </div>
      <p className="mt-2 line-clamp-2 text-sm leading-snug font-medium">{title}</p>
    </li>
  );
}
