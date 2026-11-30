import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/session';
import { getMessages } from '@/i18n/server';

export default async function Home({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  if (await currentUser()) redirect('/biblioteca');
  const { t } = await getMessages();
  const { erro } = await searchParams;

  return (
    <main className="mx-auto flex max-w-xl flex-col items-start gap-6 px-4 py-24">
      <h1 className="text-4xl font-semibold tracking-tight">{t.appName}</h1>
      <p className="text-lg text-muted">{t.tagline}</p>
      {erro === 'login' && (
        <p role="alert" className="rounded-md bg-warn-bg px-3 py-2 text-sm text-warn-fg">
          {t.loginError}
        </p>
      )}
      <a
        href="/api/auth/steam"
        className="rounded-md bg-foreground px-5 py-3 font-medium text-background hover:opacity-90"
      >
        {t.signInSteam}
      </a>
    </main>
  );
}
