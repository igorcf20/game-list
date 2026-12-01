import Link from 'next/link';
import { requireUser } from '@/lib/session';
import { getMessages } from '@/i18n/server';
import { StoreLogo } from '@/components/store-logo';
import { LanguageSwitch } from '@/app/language-switch';
import { ConnectButton } from './connect-button';
import { disconnectExtensions } from './actions';
import { db } from '@/lib/db';

const STEPS = ['extStep1', 'extStep2', 'extStep3'] as const;

export default async function ExtensionPage() {
  const user = await requireUser();
  const { t, locale } = await getMessages();
  const connectedCount = await db.extensionToken.count({ where: { userId: user.id } });

  return (
    <main className="mx-auto max-w-3xl px-5 py-6 sm:px-8">
      <div className="flex items-center justify-between">
        <Link href="/biblioteca" className="text-sm text-dust hover:text-chalk">
          {t.backToLibrary}
        </Link>
        <LanguageSwitch current={locale} />
      </div>

      <div className="mt-14 flex gap-2" aria-hidden>
        {(['GOG', 'EPIC', 'AMAZON'] as const).map((s, i) => (
          <span key={s} className="shelve" style={{ '--i': i * 3 } as React.CSSProperties}>
            <StoreLogo store={s} size={44} />
          </span>
        ))}
      </div>
      <h1 className="mt-6 max-w-[20ch] text-4xl leading-[1.05] font-bold tracking-tight [font-stretch:85%] sm:text-5xl">
        {t.extTitle}
      </h1>
      <p className="mt-5 max-w-[60ch] text-dust">{t.extIntro}</p>

      {/* Os passos são uma sequência de verdade, então vão numerados. */}
      <ol className="mt-10 space-y-4">
        {STEPS.map((key, i) => (
          <li key={key} className="flex gap-4">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-plank-hi text-sm font-semibold tabular-nums">
              {i + 1}
            </span>
            <span className="pt-1">{t[key]}</span>
          </li>
        ))}
      </ol>

      <div className="mt-10 flex flex-wrap items-start gap-4">
        <a
          href="/extensao/biblioteca-global-extensao.zip"
          className="rounded-xl bg-plank-hi px-5 py-3 font-semibold transition hover:bg-seam"
        >
          {t.extInstall}
        </a>
        <ConnectButton
          labels={{ connect: t.connectExtension, waiting: t.extWaiting, connected: t.extConnected, secret: t.extSecret }}
        />
      </div>

      {connectedCount > 0 && (
        <form action={disconnectExtensions} className="mt-12 border-t border-seam pt-6">
          <p className="mb-3 text-sm text-dust">{t.extDisconnectHelp}</p>
          <button className="text-sm text-dust underline decoration-seam underline-offset-4 hover:text-chalk">
            {t.extDisconnect}
          </button>
        </form>
      )}
    </main>
  );
}
