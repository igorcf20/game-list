export function appUrl(): string {
  return (process.env.APP_URL ?? 'http://localhost:3000').replace(/\/$/, '');
}

export function steamApiKey(): string {
  const key = process.env.STEAM_API_KEY;
  if (!key) throw new Error('STEAM_API_KEY não configurada');
  return key;
}
