import type { Locale } from '@/i18n/locale';

type Section = { heading: string; body: string[] };
export type PrivacyContent = { title: string; updated: string; intro: string; sections: Section[]; back: string };

export const privacy: Record<Locale, PrivacyContent> = {
  pt: {
    title: 'Privacidade',
    updated: 'Atualizada em 1 de dezembro de 2026',
    intro:
      'A Biblioteca Global mostra numa lista só os jogos que você tem em várias lojas. Para isso guardamos o mínimo: quem você é na Steam e a lista dos seus jogos. Nunca guardamos senha, cookie ou login de nenhuma loja.',
    back: 'Voltar',
    sections: [
      {
        heading: 'O que guardamos',
        body: [
          'Da sua conta Steam: o SteamID, o nome de exibição e a foto do perfil, que a Steam mostra publicamente.',
          'De cada jogo: o nome, a loja, o código do jogo na loja, o link da capa e, quando achamos, o jogo correspondente na IGDB.',
          'De cada loja: a data e o resultado da última sincronização.',
          'Da extensão: só um resumo criptográfico (hash) do código de conexão. O código em si fica apenas na extensão.',
          'Se você juntar ou separar jogos à mão, guardamos essa escolha.',
        ],
      },
      {
        heading: 'O que não guardamos',
        body: [
          'Senhas, cookies ou tokens da Steam, GOG, Epic ou Amazon. O login da Steam acontece no site da própria Steam, que só nos diz o seu SteamID.',
          'A extensão lê a sua biblioteca da GOG, Epic e Amazon dentro do seu navegador, com o login que você já tem, e envia para nós só nome, código e capa de cada jogo.',
          'Histórico de compras, valores pagos, e-mail, endereço ou dados de pagamento.',
        ],
      },
      {
        heading: 'Com quem falamos',
        body: [
          'Steam Web API, para buscar os jogos do seu perfil. O perfil precisa ter os jogos visíveis.',
          'IGDB (da Twitch), para reconhecer o mesmo jogo em lojas diferentes. Enviamos só nomes e códigos de jogos, nunca dados sobre você.',
          'Discord, só se você pedir para ligar sua conta de lá.',
          'A empresa que hospeda o site e o banco de dados, que guarda os dados acima.',
          'Não vendemos nem compartilhamos seus dados com mais ninguém. Não usamos anúncios nem ferramentas de rastreamento.',
        ],
      },
      {
        heading: 'Cookies',
        body: [
          'Usamos dois: um para manter você conectado (bg_session) e outro para lembrar o idioma (lang). Só enquanto você liga o Discord existe um terceiro (bg_discord_state), que dura até 10 minutos e protege esse login. Nenhum é de terceiros.',
        ],
      },
      {
        heading: 'Permissões da extensão',
        body: [
          'Acesso aos sites da GOG, Epic e Amazon Gaming, para ler a sua biblioteca quando você clica em Sincronizar.',
          'Acesso a este site, para enviar a lista e para se conectar à sua conta na página Conectar extensão.',
          'Armazenamento local, para guardar o código de conexão. A permissão de scripts é usada só para ler a página de coleção da Amazon Gaming.',
          'A extensão não lê nenhum outro site e não roda sozinha: só quando você clica em Sincronizar.',
        ],
      },
      {
        heading: 'Seus controles',
        body: [
          'Apagar minha conta, no fim da página da biblioteca, apaga na hora a conta, todos os jogos e todas as conexões de extensão.',
          'Desconectar todas as extensões, na página Conectar extensão, invalida os códigos de conexão.',
          'Para deixar de enviar jogos de uma loja, basta não sincronizar mais ou remover a extensão.',
          'Seu perfil começa oculto. Você escolhe na biblioteca entre Oculto, Público sem horas (quem tiver o link vê seu nome da Steam, jogos, notas e status) e Público com horas (mostra também as horas jogadas e coloca você no ranking de horas de cada jogo, com seu nome e avatar da Steam). Voltar para Oculto tira tudo do ar na hora.',
          'Se você ligar o Discord, guardamos só o id, o nome e o avatar da conta, para mostrar no seu perfil público. O site pede apenas o escopo "identify": não vê seus servidores, mensagens nem e-mail, e não guarda o acesso. Desligar apaga esses dados.',
          'As notas que você dá entram no ranking do site junto com as horas jogadas, sem seu nome: o ranking só mostra a nota final, quantas pessoas avaliaram e a mediana de horas.',
        ],
      },
      {
        heading: 'Dúvidas',
        body: ['Abra uma issue no repositório do projeto: github.com/igorcf20/game-list.'],
      },
    ],
  },
  en: {
    title: 'Privacy',
    updated: 'Updated December 1, 2026',
    intro:
      'Biblioteca Global shows the games you own across stores in one list. To do that we keep the minimum: who you are on Steam and your game list. We never keep a password, cookie or login from any store.',
    back: 'Back',
    sections: [
      {
        heading: 'What we keep',
        body: [
          'From your Steam account: your SteamID, display name and profile picture, which Steam shows publicly.',
          "For each game: its name, store, the store's game ID, the cover link and, when we find it, the matching IGDB game.",
          'For each store: the date and result of the last sync.',
          'For the extension: only a cryptographic hash of the connection code. The code itself stays in the extension.',
          'If you merge or split games by hand, we keep that choice.',
        ],
      },
      {
        heading: "What we don't keep",
        body: [
          "Passwords, cookies or tokens from Steam, GOG, Epic or Amazon. Steam sign-in happens on Steam's own site, which only tells us your SteamID.",
          'The extension reads your GOG, Epic and Amazon library inside your browser, with the login you already have, and sends us only the name, ID and cover of each game.',
          'Purchase history, amounts paid, email, address or payment details.',
        ],
      },
      {
        heading: 'Who we talk to',
        body: [
          'Steam Web API, to fetch the games on your profile. Your profile needs its games set to visible.',
          'IGDB (by Twitch), to recognize the same game across stores. We send only game names and IDs, never anything about you.',
          'Discord, only if you ask to link your account there.',
          'The company that hosts the site and database, which stores the data above.',
          "We don't sell or share your data with anyone else. We don't use ads or tracking tools.",
        ],
      },
      {
        heading: 'Cookies',
        body: ['We use two: one to keep you signed in (bg_session) and one to remember your language (lang). Only while you link Discord is there a third (bg_discord_state), which lasts up to 10 minutes and protects that sign-in. None is third-party.'],
      },
      {
        heading: 'Extension permissions',
        body: [
          'Access to the GOG, Epic and Amazon Gaming sites, to read your library when you click Sync.',
          'Access to this site, to send the list and to connect to your account on the Connect extension page.',
          'Local storage, to keep the connection code. The scripting permission is used only to read the Amazon Gaming collection page.',
          "The extension reads no other site and doesn't run on its own: only when you click Sync.",
        ],
      },
      {
        heading: 'Your controls',
        body: [
          'Delete my account, at the bottom of the library page, immediately deletes your account, all games and all extension connections.',
          'Disconnect all extensions, on the Connect extension page, invalidates the connection codes.',
          'To stop sending a store’s games, just stop syncing or remove the extension.',
          'Your profile starts hidden. In the library you choose Hidden, Public without hours (anyone with the link sees your Steam name, games, scores and statuses) or Public with hours (also shows your hours played and puts you in each game’s hours ranking, with your Steam name and avatar). Switching back to Hidden takes it all down right away.',
          'If you link Discord, we keep only the account id, name and avatar, to show on your public profile. The site asks only for the "identify" scope: it can’t see your servers, messages or email, and it doesn’t keep access. Unlinking deletes this data.',
          'Your scores go into the site ranking along with your hours played, without your name: the ranking only shows the final score, how many people rated and the median hours.',
        ],
      },
      {
        heading: 'Questions',
        body: ["Open an issue in the project's repository: github.com/igorcf20/game-list."],
      },
    ],
  },
};
