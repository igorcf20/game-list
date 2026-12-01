import { cookies, headers } from 'next/headers';
import { pickLocale, type Locale } from '@/i18n/locale';
import { messages, type Messages } from '@/i18n/messages';

export async function getLocale(): Promise<Locale> {
  const [c, h] = await Promise.all([cookies(), headers()]);
  return pickLocale(c.get('lang')?.value, h.get('accept-language'));
}

export async function getMessages(): Promise<{ locale: Locale; t: Messages }> {
  const locale = await getLocale();
  return { locale, t: messages[locale] };
}
