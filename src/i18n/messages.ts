import type { Locale } from '@/i18n/locale';

const pt = {
  appName: 'Biblioteca Global',
  tagline: 'Todos os seus jogos, numa lista só.',
  signInSteam: 'Entrar com Steam',
  landingBody:
    'Steam, GOG, Epic e Amazon guardam seus jogos em lugares diferentes. Entre com a Steam e veja tudo que você tem, e onde cada jogo está.',
  allGames: 'Todos os jogos',
  storesHeading: 'Lojas',
  viaExtension: 'Conecte pela extensão',
  coverMissing: 'Sem capa',
  loginError: 'Não foi possível entrar com a Steam. Tente de novo.',
  searchPlaceholder: 'Buscar jogo',
  searchButton: 'Buscar',
  allStores: 'Todas as lojas',
  syncSteam: 'Sincronizar Steam',
  syncing: 'Sincronizando…',
  syncFailed: 'Falhou. Tente de novo.',
  signOut: 'Sair',
  syncedAt: 'Sincronizado em',
  neverSynced: 'Ainda não sincronizado',
  steamPrivate:
    'Seu perfil Steam está com os jogos ocultos. Em Steam → Perfil → Editar perfil → Privacidade, deixe "Detalhes de jogos" como Público e sincronize de novo.',
  steamError: 'Não conseguimos sincronizar a Steam agora. Mostramos a última lista salva.',
  noGames: 'Nenhum jogo encontrado.',
  gamesCount: 'jogos',
  deleteAccount: 'Apagar minha conta',
  deleteConfirm: 'Isso apaga sua conta e toda a sua lista de jogos. Continuar?',
} as const;

type Messages = Record<keyof typeof pt, string>;

const en: Messages = {
  appName: 'Global Library',
  tagline: 'All your games, in one list.',
  signInSteam: 'Sign in with Steam',
  landingBody:
    'Steam, GOG, Epic and Amazon keep your games in different places. Sign in with Steam and see everything you own, and where each game lives.',
  allGames: 'All games',
  storesHeading: 'Stores',
  viaExtension: 'Connect with the extension',
  coverMissing: 'No cover',
  loginError: "We couldn't sign you in with Steam. Please try again.",
  searchPlaceholder: 'Search games',
  searchButton: 'Search',
  allStores: 'All stores',
  syncSteam: 'Sync Steam',
  syncing: 'Syncing…',
  syncFailed: 'Failed. Try again.',
  signOut: 'Sign out',
  syncedAt: 'Synced on',
  neverSynced: 'Not synced yet',
  steamPrivate:
    'Your Steam profile hides your games. In Steam → Profile → Edit Profile → Privacy Settings, set "Game details" to Public and sync again.',
  steamError: "We couldn't sync Steam right now. Showing your last saved list.",
  noGames: 'No games found.',
  gamesCount: 'games',
  deleteAccount: 'Delete my account',
  deleteConfirm: 'This deletes your account and your whole game list. Continue?',
};

export type { Messages };
export const messages: Record<Locale, Messages> = { pt, en };
