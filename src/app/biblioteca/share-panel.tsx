'use client';

import { useState, useTransition } from 'react';
import type { Messages } from '@/i18n/messages';
import { setPublicProfile } from './actions';

/** Liga/desliga o link público da biblioteca e copia o link. */
export function SharePanel({ t, base, slug: initial, className = '' }: { t: Messages; base: string; slug: string | null; className?: string }) {
  const [slug, setSlug] = useState(initial);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const url = slug ? `${base}/u/${slug}` : null;

  const toggle = (on: boolean) =>
    start(async () => {
      setFailed(false);
      setCopied(false);
      const res = await setPublicProfile(on);
      if (!res.ok) return setFailed(true);
      setSlug(res.slug);
    });
  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // Sem permissão de área de transferência: o link continua visível para copiar à mão.
    }
  };

  return (
    <section aria-labelledby="share-heading" className={`rounded-xl border border-seam p-3.5 ${className}`}>
      <h2 id="share-heading" className="text-sm font-semibold">
        {t.shareHeading}
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-dust">{url ? t.sharePublic : t.sharePrivate}</p>
      {url ? (
        <>
          <a href={url} target="_blank" rel="noopener noreferrer" className="mt-2 block truncate text-sm text-glow underline decoration-glow/40 underline-offset-4">
            {url.replace(/^https?:\/\//, '')}
          </a>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={copy}
              className="rounded-lg bg-glow px-3 py-1.5 text-sm font-semibold text-shelf transition hover:brightness-110"
            >
              {copied ? t.shareCopied : t.shareCopy}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => toggle(false)}
              className="rounded-lg px-2 py-1.5 text-sm text-dust underline decoration-seam underline-offset-4 hover:text-chalk disabled:opacity-50"
            >
              {t.shareDisable}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-1 text-xs leading-relaxed text-dust">{t.shareHelp}</p>
          <button
            type="button"
            disabled={pending}
            onClick={() => toggle(true)}
            className="mt-3 rounded-lg bg-plank-hi px-3 py-1.5 text-sm font-medium transition hover:bg-seam disabled:opacity-50"
          >
            {t.shareEnable}
          </button>
        </>
      )}
      {failed && (
        <p role="alert" className="mt-2 text-xs text-warn-fg">
          {t.shareFailed}
        </p>
      )}
      <span className="sr-only" aria-live="polite">
        {copied ? t.shareCopied : ''}
      </span>
    </section>
  );
}
