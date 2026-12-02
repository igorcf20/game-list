import Link from 'next/link';
import type { Messages } from '@/i18n/messages';
import type { Locale } from '@/i18n/locale';
import { LanguageSwitch } from '@/app/language-switch';

const TABS = [
  { href: '/biblioteca', key: 'navLibrary' },
  { href: '/sugestoes', key: 'navSuggestions' },
  { href: '/ranking', key: 'navRanking' },
] as const;

export function AppHeader({ t, locale, userName, current }: { t: Messages; locale: Locale; userName: string; current: (typeof TABS)[number]['href'] }) {
  return (
    <header className="col-span-full flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-6">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
        <Link href="/biblioteca" className="text-2xl font-bold tracking-tight [font-stretch:85%]">
          {t.appName}
        </Link>
        <nav className="flex gap-1" aria-label={t.appName}>
          {TABS.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={current === tab.href ? 'page' : undefined}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                current === tab.href ? 'bg-plank-hi text-chalk' : 'text-dust hover:bg-plank hover:text-chalk'
              }`}
            >
              {t[tab.key]}
            </Link>
          ))}
        </nav>
      </div>
      <div className="flex items-center gap-3">
        <LanguageSwitch current={locale} />
        <span className="hidden text-sm text-dust sm:inline">{userName}</span>
        <form action="/api/auth/logout" method="post">
          <button className="rounded-lg px-3 py-2 text-sm text-dust transition hover:bg-plank hover:text-chalk">{t.signOut}</button>
        </form>
      </div>
    </header>
  );
}
