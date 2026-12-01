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
  storeLoggedOut: 'Entre na {store} e sincronize de novo',
  storeError: 'Falhou na última vez',
  steamPrivateShort: 'Perfil com jogos ocultos',
  connectExtension: 'Conectar extensão',
  extTitle: 'Traga GOG, Epic e Amazon para a sua lista',
  extIntro:
    'Essas lojas não têm uma forma oficial de compartilhar sua biblioteca. A extensão lê a lista no seu navegador, com o login que você já tem, e envia só o nome de cada jogo. Sua senha nunca sai do navegador.',
  extStep1: 'Instale a extensão Biblioteca Global no navegador.',
  extStep2: 'Volte a esta página e clique em Conectar extensão.',
  extStep3: 'Abra a extensão e clique em Sincronizar. Faça isso sempre que comprar ou resgatar um jogo.',
  extConnected: 'Pronto. A extensão está conectada a esta conta.',
  extWaiting: 'Código criado. Se a extensão estiver instalada, ela se conecta sozinha em alguns segundos.',
  extSecret: 'Este código dá acesso para enviar jogos à sua conta. Não compartilhe.',
  extInstall: 'Baixar a extensão',
  backToLibrary: 'Voltar para a biblioteca',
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
  storeLoggedOut: 'Sign in to {store} and sync again',
  storeError: 'Failed last time',
  steamPrivateShort: 'Profile hides games',
  connectExtension: 'Connect extension',
  extTitle: 'Bring GOG, Epic and Amazon into your list',
  extIntro:
    "These stores have no official way to share your library. The extension reads the list in your browser, using the sign-in you already have, and sends only each game's name. Your password never leaves the browser.",
  extStep1: 'Install the Global Library extension in your browser.',
  extStep2: 'Come back to this page and click Connect extension.',
  extStep3: 'Open the extension and click Sync. Do it whenever you buy or claim a game.',
  extConnected: 'Done. The extension is connected to this account.',
  extWaiting: 'Code created. If the extension is installed, it connects by itself in a few seconds.',
  extSecret: 'This code lets someone send games to your account. Do not share it.',
  extInstall: 'Download the extension',
  backToLibrary: 'Back to the library',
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
