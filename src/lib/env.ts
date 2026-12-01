/**
 * Endereço público do site. Em produção é obrigatório (APP_URL, ou o domínio de produção da Vercel):
 * cair em localhost lá quebraria o login da Steam sem aviso.
 */
export function appUrl(env: NodeJS.ProcessEnv = process.env): string {
  const url = env.APP_URL || (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : '');
  if (url) return url.replace(/\/$/, '');
  if (env.NODE_ENV === 'production') throw new Error('APP_URL não configurada');
  return 'http://localhost:3000';
}

export function steamApiKey(): string {
  const key = process.env.STEAM_API_KEY;
  if (!key) throw new Error('STEAM_API_KEY não configurada');
  return key;
}
