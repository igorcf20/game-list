import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import type { Locale } from '@/i18n/locale';

async function setLanguage(formData: FormData) {
  'use server';
  const lang = formData.get('lang') === 'pt' ? 'pt' : 'en';
  (await cookies()).set('lang', lang, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
  revalidatePath('/', 'layout');
}

export function LanguageSwitch({ current }: { current: Locale }) {
  return (
    <form action={setLanguage} className="flex gap-1 text-xs font-medium">
      {(['pt', 'en'] as const).map((lang) => (
        <button
          key={lang}
          name="lang"
          value={lang}
          aria-pressed={current === lang}
          className={`rounded px-2 py-1 uppercase ${current === lang ? 'bg-foreground text-background' : 'text-muted hover:text-foreground'}`}
        >
          {lang}
        </button>
      ))}
    </form>
  );
}
