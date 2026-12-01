import { siEpicgames, siGogdotcom } from 'simple-icons';
import { APP_URL } from './config';
import type { StoreKey, SyncOutcome } from './sync';

const pt = navigator.language.toLowerCase().startsWith('pt');
const T = pt
  ? {
      title: 'Biblioteca Global',
      intro: 'Lê sua lista na GOG, Epic e Amazon com o login deste navegador e envia só o nome dos jogos.',
      sync: 'Sincronizar', syncing: 'Sincronizando…', open: 'Abrir minha biblioteca',
      notConnected: 'Conecte a extensão primeiro em', never: 'Ainda não sincronizado',
      games: (n: number) => `${n} jogos`, loggedOut: (s: string) => `Entre na ${s}`, error: 'Falhou', last: 'Última sincronização:',
      reconnect: 'Conecte de novo', privacy: 'Privacidade',
    }
  : {
      title: 'Global Library',
      intro: 'Reads your GOG, Epic and Amazon lists with this browser’s sign-in and sends only game names.',
      sync: 'Sync', syncing: 'Syncing…', open: 'Open my library',
      notConnected: 'Connect the extension first at', never: 'Not synced yet',
      games: (n: number) => `${n} games`, loggedOut: (s: string) => `Sign in to ${s}`, error: 'Failed', last: 'Last sync:',
      reconnect: 'Connect again', privacy: 'Privacy',
    };

const STORES: { key: StoreKey; label: string; bg: string; fg: string; path?: string }[] = [
  { key: 'gog', label: 'GOG', bg: '#86328a', fg: '#fff', path: siGogdotcom.path },
  { key: 'epic', label: 'Epic Games', bg: '#2a2a2a', fg: '#fff', path: siEpicgames.path },
  { key: 'amazon', label: 'Amazon', bg: '#ff9900', fg: '#1a1306' },
];

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function stateText(s: (typeof STORES)[number], o: SyncOutcome | undefined): [string, string] {
  if (!o) return [T.never, ''];
  switch (o.status) {
    case 'OK': return [T.games(o.gameCount), 'ok'];
    case 'LOGGED_OUT': return [T.loggedOut(s.label), 'warn'];
    case 'NOT_CONNECTED': return [T.reconnect, 'warn'];
    default: return [T.error, 'warn'];
  }
}

function render(results: Partial<Record<StoreKey, SyncOutcome>> = {}) {
  const list = $('stores');
  list.replaceChildren(
    ...STORES.map((s, i) => {
      const li = document.createElement('li');
      li.style.setProperty('--i', String(i));
      const logo = document.createElement('span');
      logo.className = 'logo';
      logo.style.background = s.bg;
      logo.style.color = s.fg;
      if (s.path) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', s.path);
        svg.append(path);
        logo.append(svg);
      } else {
        logo.textContent = 'a';
        logo.style.fontWeight = '800';
      }
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = s.label;
      const [text, tone] = stateText(s, results[s.key]);
      const state = document.createElement('span');
      state.className = `state ${tone}`;
      state.textContent = text;
      li.append(logo, name, state);
      return li;
    }),
  );
}

async function init() {
  $('title').textContent = T.title;
  $('intro').textContent = T.intro;
  const open = $<HTMLAnchorElement>('open');
  open.textContent = T.open;
  open.href = `${APP_URL}/biblioteca`;
  const privacyLink = $<HTMLAnchorElement>('privacy');
  privacyLink.textContent = T.privacy;
  privacyLink.href = `${APP_URL}/privacidade`;
  const button = $<HTMLButtonElement>('sync');
  button.textContent = T.sync;

  type LastSync = { at: string; results: Partial<Record<StoreKey, SyncOutcome>> };
  const { token, lastSync } = (await chrome.storage.local.get(['token', 'lastSync'])) as { token?: string; lastSync?: LastSync };
  render(lastSync?.results);
  if (lastSync?.at) $('note').textContent = `${T.last} ${new Date(lastSync.at).toLocaleString()}`;
  if (!token) {
    button.disabled = true;
    const note = $('note');
    note.textContent = `${T.notConnected} `;
    const link = document.createElement('a');
    link.href = `${APP_URL}/extensao`;
    link.target = '_blank';
    link.textContent = `${new URL(APP_URL).host}/extensao`;
    note.append(link);
    return;
  }

  button.addEventListener('click', async () => {
    button.disabled = true;
    button.innerHTML = `<span class="spin" aria-hidden="true"></span>${T.syncing}`;
    const res = (await chrome.runtime.sendMessage({ type: 'sync' })) as Partial<LastSync> & { error?: string };
    button.disabled = false;
    button.textContent = T.sync;
    if (res?.results && res.at) {
      render(res.results);
      $('note').textContent = `${T.last} ${new Date(res.at).toLocaleString()}`;
    } else {
      $('note').textContent = T.error;
    }
  });
}

init();
