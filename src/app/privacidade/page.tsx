import type { Metadata } from 'next';
import Link from 'next/link';
import { getMessages } from '@/i18n/server';
import { LanguageSwitch } from '@/app/language-switch';
import { privacy } from './content';

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getMessages();
  return { title: `${privacy[locale].title} · ${t.appName}` };
}

export default async function PrivacyPage() {
  const { locale } = await getMessages();
  const c = privacy[locale];

  return (
    <main className="mx-auto max-w-2xl px-5 py-6 sm:px-8">
      <div className="flex items-center justify-between">
        <Link href="/" className="text-sm text-dust hover:text-chalk">
          {c.back}
        </Link>
        <LanguageSwitch current={locale} />
      </div>
      <h1 className="mt-14 text-4xl font-bold tracking-tight [font-stretch:85%] sm:text-5xl">{c.title}</h1>
      <p className="mt-2 text-sm text-dust">{c.updated}</p>
      <p className="mt-8 text-lg leading-relaxed">{c.intro}</p>
      {c.sections.map((s) => (
        <section key={s.heading} className="mt-10">
          <h2 className="text-xl font-semibold">{s.heading}</h2>
          <ul className="mt-3 space-y-2.5 text-dust leading-relaxed">
            {s.body.map((p) => (
              <li key={p} className="relative pl-5 before:absolute before:top-[0.7em] before:left-0 before:h-1.5 before:w-1.5 before:rounded-full before:bg-seam">
                {p}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
