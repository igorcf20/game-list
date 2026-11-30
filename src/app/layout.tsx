import type { Metadata } from 'next';
import './globals.css';
import { getLocale } from '@/i18n/server';
import { LanguageSwitch } from '@/app/language-switch';

export const metadata: Metadata = {
  title: 'Biblioteca Global',
  description: 'Todos os seus jogos, de todas as lojas, numa lista só.',
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  return (
    <html lang={locale === 'pt' ? 'pt-BR' : 'en'}>
      <body className="min-h-screen antialiased">
        <div className="mx-auto flex max-w-6xl justify-end px-4 pt-4">
          <LanguageSwitch current={locale} />
        </div>
        {children}
      </body>
    </html>
  );
}
