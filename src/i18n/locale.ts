export type Locale = 'pt' | 'en';

export function pickLocale(cookie: string | undefined, acceptLanguage: string | null): Locale {
  if (cookie === 'pt' || cookie === 'en') return cookie;
  return acceptLanguage?.trim().toLowerCase().startsWith('pt') ? 'pt' : 'en';
}
