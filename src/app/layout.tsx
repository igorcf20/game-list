import type { Metadata } from 'next';
import '@fontsource-variable/bricolage-grotesque';
import './globals.css';
import { getLocale } from '@/i18n/server';

export const metadata: Metadata = {
  title: 'Biblioteca Global',
  description: 'Todos os seus jogos, de todas as lojas, numa lista só.',
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  return (
    <html lang={locale === 'pt' ? 'pt-BR' : 'en'}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
