import { APP_URL } from './config';
import { readGog } from './readers/gog';
import { readEpic } from './readers/epic';
import { AMAZON_COLLECTION_URL, AMAZON_SELECTORS, amazonResult } from './readers/amazon';
import type { StoreLibraryResult } from './readers/types';
import { scrapeAmazon } from './amazon-scrape';
import { syncAll, type StoreKey } from './sync';

async function readAmazon(): Promise<StoreLibraryResult> {
  const tab = await chrome.tabs.create({ url: AMAZON_COLLECTION_URL, active: false });
  try {
    await waitForLoad(tab.id!, 30_000);
    // Sem login, a Amazon redireciona para a página de entrar (outro domínio).
    const loaded = await chrome.tabs.get(tab.id!);
    // Sem permissão para a página de login, a URL vem vazia: também é sinal de que saiu do Prime Gaming.
    if (!loaded.url?.startsWith('https://gaming.amazon.com/')) return { status: 'LOGGED_OUT' };
    // A coleção é montada por JavaScript depois do carregamento.
    await new Promise((r) => setTimeout(r, 4000));
    const [res] = await chrome.scripting.executeScript({
      target: { tabId: tab.id! },
      func: scrapeAmazon,
      args: [AMAZON_SELECTORS],
    });
    return amazonResult(res?.result);
  } finally {
    if (tab.id) chrome.tabs.remove(tab.id).catch(() => {});
  }
}

function waitForLoad(tabId: number, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      reject(new Error('timeout'));
    }, timeoutMs);
    const listener = (id: number, info: { status?: string }) => {
      if (id === tabId && info.status === 'complete') {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    };
    chrome.tabs.onUpdated.addListener(listener);
  });
}

async function runSync() {
  const { token } = await chrome.storage.local.get('token');
  if (!token) return { error: 'NOT_CONNECTED' as const };
  const results = await syncAll({
    readers: { gog: () => readGog(fetch), epic: () => readEpic(fetch), amazon: readAmazon },
    post: async (store: StoreKey, body) => {
      const res = await fetch(`${APP_URL}/api/import/${store}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      if (!res.ok) return { ok: false, status: res.status };
      const data = await res.json();
      return { ok: true, gameCount: Number(data.gameCount) || 0 };
    },
  });
  const lastSync = { at: new Date().toISOString(), results };
  await chrome.storage.local.set({ lastSync });
  return lastSync;
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === 'sync') {
    runSync().then(sendResponse, (err) => sendResponse({ error: String(err) }));
    return true;
  }
  if (msg?.type === 'connected' && sender.url?.startsWith(`${APP_URL}/extensao`)) {
    chrome.storage.local.set({ token: msg.token }).then(() => sendResponse({ ok: true }));
    return true;
  }
  return false;
});
