import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/session';
import { getMessages } from '@/i18n/server';
import { StoreLogo } from '@/components/store-logo';
import { LanguageSwitch } from '@/app/language-switch';
import { STORES } from '@/lib/library/stores';

export default async function Home({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  if (await currentUser()) redirect('/biblioteca');
  const { t, locale } = await getMessages();
  const { erro } = await searchParams;

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-5 py-6 sm:px-8">
      <div className="flex justify-end">
        <LanguageSwitch current={locale} />
      </div>
      <section className="flex flex-1 flex-col justify-center gap-8 py-16">
        <div className="flex gap-2" aria-hidden>
          {STORES.map((s, i) => (
            <span key={s} className="shelve" style={{ '--i': i * 3 } as React.CSSProperties}>
              <StoreLogo store={s} size={48} className="shadow-lg shadow-black/30" />
            </span>
          ))}
        </div>
        <h1 className="max-w-[16ch] text-5xl leading-[1.02] font-bold tracking-tight [font-stretch:85%] sm:text-7xl">
          {t.tagline}
        </h1>
        <p className="max-w-[52ch] text-lg text-dust">{t.landingBody}</p>
        {erro === 'login' && (
          <p role="alert" className="max-w-xl rounded-lg bg-warn-bg px-4 py-3 text-sm text-warn-fg">
            {t.loginError}
          </p>
        )}
        <div>
          <a
            href="/api/auth/steam"
            className="inline-flex items-center gap-3 rounded-xl bg-chalk px-5 py-3 font-semibold text-shelf transition hover:-translate-y-0.5 hover:shadow-[0_10px_30px_-10px_var(--glow)]"
          >
            <StoreLogo store="STEAM" size={26} />
            {t.signInSteam}
          </a>
        </div>
      </section>
      <footer className="pb-2 text-sm">
        <a href="/privacidade" className="text-dust underline decoration-seam underline-offset-4 hover:text-chalk">
          {t.privacy}
        </a>
      </footer>
    </main>
  );
}
