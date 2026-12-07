'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { Messages } from '@/i18n/messages';
import type { Visibility } from '@/lib/library/public-profile';
import { DiscordMark } from '@/components/discord-mark';
import { setProfileVisibility, unlinkDiscord } from './actions';

const OPTIONS: Visibility[] = ['hidden', 'public', 'public-hours'];
export type DiscordNotice = 'ok' | 'erro' | 'em-uso' | 'indisponivel';

/** Privacidade do perfil (oculto / sem horas / com horas), link para copiar e conta do Discord. */
export function ProfilePanel({
  t,
  base,
  slug: initialSlug,
  visibility: initial,
  discordName: initialDiscord,
  discordNotice,
  idPrefix,
  className = '',
}: {
  t: Messages;
  base: string;
  slug: string | null;
  visibility: Visibility;
  discordName: string | null;
  discordNotice: DiscordNotice | null;
  /** O painel aparece duas vezes (barra lateral e rodapé no celular): ids não podem repetir. */
  idPrefix: string;
  className?: string;
}) {
  const [visibility, setVis] = useState(initial);
  const [slug, setSlug] = useState(initialSlug);
  const [discordName, setDiscordName] = useState(initialDiscord);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState(discordNotice);
  const router = useRouter();
  const url = slug ? `${base}/u/${slug}` : null;

  // O aviso do Discord vem na URL (?discord=ok); tira da barra para não reaparecer ao recarregar.
  useEffect(() => {
    if (!discordNotice) return;
    const u = new URL(window.location.href);
    u.searchParams.delete('discord');
    window.history.replaceState(null, '', u);
  }, [discordNotice]);

  const choose = (v: Visibility) => {
    if (v === visibility) return;
    const before = visibility;
    setVis(v);
    setFailed(false);
    setCopied(false);
    start(async () => {
      const res = await setProfileVisibility(v);
      if (!res.ok) {
        setVis(before);
        setFailed(true);
        return;
      }
      setSlug(res.slug);
      // O painel aparece duas vezes na página (barra lateral e rodapé): a outra cópia recarrega com o valor novo.
      router.refresh();
    });
  };
  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // Sem permissão de área de transferência: o link continua visível para copiar à mão.
    }
  };
  const unlink = () =>
    start(async () => {
      const res = await unlinkDiscord();
      if (!res.ok) return setFailed(true);
      setDiscordName(null);
      setNotice(null);
      router.refresh();
    });

  return (
    <section aria-labelledby={`${idPrefix}-profile`} className={`rounded-xl border border-seam p-3.5 ${className}`}>
      <h2 id={`${idPrefix}-profile`} className="text-sm font-semibold">
        {t.privacyHeading}
      </h2>
      <fieldset className="mt-2 space-y-1" disabled={pending}>
        <legend className="sr-only">{t.privacyHeading}</legend>
        {OPTIONS.map((v) => (
          <label
            key={v}
            className={`flex cursor-pointer gap-2.5 rounded-lg px-2 py-1.5 transition ${visibility === v ? 'bg-plank-hi' : 'hover:bg-plank'}`}
          >
            <input
              type="radio"
              name={`${idPrefix}-visibility`}
              value={v}
              checked={visibility === v}
              onChange={() => choose(v)}
              className="mt-1 accent-[var(--glow)]"
            />
            <span>
              <span className="block text-sm font-medium">{t[`vis_${v}`]}</span>
              <span className="block text-xs leading-snug text-dust">{t[`vis_${v}_help`]}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {url && (
        <div className="mt-3">
          <a href={url} target="_blank" rel="noopener noreferrer" className="block truncate text-sm text-glow underline decoration-glow/40 underline-offset-4">
            {url.replace(/^https?:\/\//, '')}
          </a>
          <button
            type="button"
            onClick={copy}
            className="mt-2 rounded-lg bg-glow px-3 py-1.5 text-sm font-semibold text-shelf transition hover:brightness-110"
          >
            {copied ? t.shareCopied : t.shareCopy}
          </button>
        </div>
      )}

      <div className="mt-4 border-t border-seam pt-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <DiscordMark size={15} className="text-[#8c95f5]" />
          {t.discordHeading}
        </h3>
        {discordName ? (
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm">
            <span className="min-w-0 truncate">{t.discordLinked.replace('{name}', discordName)}</span>
            <button
              type="button"
              disabled={pending}
              onClick={unlink}
              className="text-dust underline decoration-seam underline-offset-4 hover:text-chalk disabled:opacity-50"
            >
              {t.discordUnlink}
            </button>
          </p>
        ) : (
          <>
            <p className="mt-1 text-xs leading-snug text-dust">{t.discordHelp}</p>
            <a
              href="/api/auth/discord"
              className="mt-2 inline-flex items-center gap-2 rounded-lg bg-[#5865F2] px-3 py-1.5 text-sm font-semibold text-white transition hover:brightness-110"
            >
              <DiscordMark size={15} />
              {t.discordLink}
            </a>
          </>
        )}
        {notice && (
          <p role="status" className={`mt-2 text-xs ${notice === 'ok' ? 'text-good' : 'text-warn-fg'}`}>
            {t[`discord_${notice}`]}
          </p>
        )}
      </div>

      {failed && (
        <p role="alert" className="mt-2 text-xs text-warn-fg">
          {t.privacyFailed}
        </p>
      )}
      <span className="sr-only" aria-live="polite">
        {copied ? t.shareCopied : ''}
      </span>
    </section>
  );
}
