import Link from 'next/link';
import type { User } from '@prisma/client';
import type { Messages } from '@/i18n/messages';
import type { Locale } from '@/i18n/locale';
import { AppHeader } from '@/components/app-header';
import { LanguageSwitch } from '@/app/language-switch';

/** Topo das páginas de ranking: com login, as abas do app; sem login, o convite para entrar. */
export function RankingHeader({ user, t, locale }: { user: User | null; t: Messages; locale: Locale }) {
  if (user) return <AppHeader t={t} locale={locale} userName={user.displayName} current="/ranking" />;
  return (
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
  );
}

/** Notas | Horas jogadas */
export function RankingTabs({ current, t }: { current: 'scores' | 'hours'; t: Messages }) {
  const tabs = [
    { key: 'scores', href: '/ranking', label: t.rankingTabScores },
    { key: 'hours', href: '/ranking/horas', label: t.rankingTabHours },
  ] as const;
  return (
    <nav aria-label={t.navRanking} className="mt-2 flex gap-1 border-b border-seam">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={current === tab.key ? 'page' : undefined}
          className={`-mb-px border-b-2 px-3 py-2.5 text-sm font-medium transition ${
            current === tab.key ? 'border-glow text-chalk' : 'border-transparent text-dust hover:text-chalk'
          }`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
