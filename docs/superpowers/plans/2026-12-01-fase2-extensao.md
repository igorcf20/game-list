# Fase 2: extensão para GOG, Epic e Amazon — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Uma extensão de navegador (Chrome e Firefox, Manifest V3) que lê as bibliotecas de GOG, Epic e Amazon com a sessão que o usuário já tem aberta e envia só a lista de jogos para o site, que as mostra junto com a Steam.

**Architecture:** O site ganha um token de extensão (guardado só como hash) e uma rota `POST /api/import/[loja]`. A sincronização da Steam vira um caso de `syncStoreLibrary`, genérica por loja. A extensão fica em `extension/`: um leitor por loja com parser puro testado por fixtures, um service worker que roda os leitores e envia ao site, um popup e um content script que pega o token na página `/extensao` do site.

**Tech Stack:** o da fase 1 + esbuild para empacotar a extensão.

**Spec:** `docs/superpowers/specs/2026-11-30-biblioteca-global-design.md`

**Fora deste plano:** casamento pela IGDB (fica para a fase 3; continua `normalizeTitle`), juntar/separar jogos manualmente, publicação nas lojas de extensões.

## Global Constraints

- O servidor nunca recebe senha, cookie ou token das lojas. A extensão envia só `{ id, title, coverUrl }` por jogo.
- Token de extensão: 32 bytes aleatórios em base64url, guardado no banco só como SHA-256. Um usuário pode ter vários; apagar a conta apaga todos.
- `POST /api/import/[loja]` aceita só `gog`, `epic`, `amazon`; no máximo 20.000 jogos; título com até 300 caracteres.
- Permissões da extensão: só os domínios das lojas e o do site (`host_permissions`), mais `storage`.
- Textos visíveis em pt e en (site e extensão).
- Endpoints das lojas não são oficiais: cada leitor é isolado, e uma falha vira status da loja, nunca derruba os outros.

## Review Focus

1. **Usuário deslogado numa loja:** a loja responde HTML ou 401. Esperado: status `LOGGED_OUT` e aviso "Entre na <loja> e sincronize de novo", lista anterior mantida. Teste nas Tasks 1, 3 e 4.
2. **Token inválido, revogado ou ausente na importação:** 401, nada gravado. Teste na Task 2.
3. **Pedido Epic reembolsado:** não aparece como jogo. Teste na Task 4.
4. **Corpo de importação malformado ou gigante:** 400, nada gravado. Teste na Task 2.
5. **Paginação:** GOG com várias páginas e Epic com `nextPageToken`; nenhum jogo perdido e sem laço infinito. Teste na Task 4.

---

### Task 1: Sincronização genérica por loja

**Files:** Modify `prisma/schema.prisma` (enum `SyncStatus` ganha `LOGGED_OUT`), `src/lib/sync/steam-sync.ts` → `src/lib/sync/store-sync.ts`; Modify `src/lib/sync/run-steam-sync.ts`, `src/lib/sync/daily.ts`. Test: `tests/lib/sync/store-sync.test.ts` (os testes de steam-sync passam a usar a função genérica).

**Interfaces:**
- Produces: `type StoreGame = { id: string; title: string; coverUrl: string | null }`; `type StoreLibraryResult = { status: 'OK'; games: StoreGame[] } | { status: 'PRIVATE' } | { status: 'LOGGED_OUT' } | { status: 'ERROR'; error: string }`; `syncStoreLibrary(userId: string, store: Store, result: StoreLibraryResult, now?: Date): Promise<{ status: SyncStatus; gameCount: number }>`; `syncSteamLibrary` continua existindo, buscando e chamando a genérica.

- [ ] Teste: os casos da fase 1 rodando para `GOG` (OK grava, repetir não duplica, removido some, ERROR/LOGGED_OUT mantém lista e marca status, outras lojas intocadas).
- [ ] Ver falhar, implementar, ver passar (suíte inteira), commit `feat: sincronização genérica por loja`.

### Task 2: Token de extensão e rota de importação

**Files:** `prisma/schema.prisma` (`model ExtensionToken { id; userId; tokenHash String @unique; createdAt; lastUsedAt DateTime? }`, cascade), `src/lib/extension-token.ts`, `src/lib/import/validate.ts`, `src/app/api/import/[store]/route.ts`. Tests: `tests/lib/extension-token.test.ts`, `tests/lib/import/validate.test.ts`.

**Interfaces:**
- Produces: `createExtensionToken(userId): Promise<string>`; `userIdForToken(token: string | null): Promise<string | null>` (atualiza `lastUsedAt`); `parseImportBody(store: string, body: unknown): { ok: true; store: Store; result: StoreLibraryResult } | { ok: false; error: string }`.
- Rota: `Authorization: Bearer <token>`; corpo `{ status: 'OK', games: [...] } | { status: 'LOGGED_OUT' } | { status: 'ERROR', error }`; resposta `{ status, gameCount }`.

- [ ] Testes: token criado acha o usuário; token errado, vazio ou de conta apagada → null; só o hash fica no banco. Corpo: loja `steam` ou desconhecida recusada; mais de 20.000 jogos recusado; título vazio/longo recusado; id não string recusado; corpo válido aceito.
- [ ] Ver falhar, implementar, ver passar, commit `feat: token de extensão e importação por loja`.

### Task 3: Página "Conectar extensão" e status de cada loja

**Files:** `src/app/extensao/page.tsx`, `src/app/biblioteca/page.tsx`, `src/i18n/messages.ts`.

- Página `/extensao` (logada): explica os 3 passos (instalar, conectar, sincronizar), botão "Conectar extensão" (server action cria token e renderiza `<div id="bg-extension-token" data-token="…">` uma vez), aviso de que o código não deve ser compartilhado.
- Barra lateral: status real de GOG/Epic/Amazon vindo de `StoreSync` (data, `LOGGED_OUT` → "Entre na <loja> e sincronize de novo", `ERROR`), link "Conectar extensão" quando a loja nunca sincronizou.
- [ ] `npm run build`, screenshots pt/en, commit `feat: página de conexão da extensão e status por loja`.

### Task 4: Leitores GOG, Epic e Amazon (parsers puros)

**Files:** `extension/src/readers/{gog,epic,amazon}.ts`, `extension/src/readers/types.ts`; fixtures em `extension/tests/fixtures/`. Tests: `extension/tests/readers.test.ts`.

**Interfaces:** cada leitor exporta `read<Loja>(fetchFn: typeof fetch): Promise<StoreLibraryResult>` e o parser puro usado por ele.
- GOG: `GET https://embed.gog.com/account/getFilteredProducts?mediaType=1&page=N` (`credentials: 'include'`), páginas até `totalPages` (teto 200). Resposta não-JSON ou 401 → `LOGGED_OUT`. Capa: `https:${image}_392.jpg`.
- Epic: `GET https://www.epicgames.com/account/v2/payment/ajaxGetOrderHistory?locale=en-US&nextPageToken=…` até não haver token (teto 200 páginas, token repetido encerra). Ignora pedidos/itens `REFUNDED`. Id = `namespace:offerId`. 401/403/HTML → `LOGGED_OUT`.
- Amazon: lê a página de coleção do Prime Gaming numa aba em segundo plano com content script; seletores isolados em uma constante. **Não verificado contra a loja real** (sem acesso daqui): marcado experimental até o teste com conta real.
- [ ] Testes com fixtures: página única, várias páginas, deslogado, reembolso, token repetido, resposta vazia.
- [ ] Ver falhar, implementar, ver passar, commit `feat: leitores das lojas da extensão`.

### Task 5: Extensão (service worker, popup, conexão) e build

**Files:** `extension/manifest.json`, `extension/src/{background,popup,connect,amazon-scrape}.ts`, `extension/popup.html`, `extension/build.mjs`, `extension/README.md`; script `npm run build:extension` gera `extension/dist/`.

- Conexão: content script em `<APP_URL>/extensao*` lê `#bg-extension-token`, guarda em `chrome.storage.local` e avisa a página.
- Popup: logos das 3 lojas, botão "Sincronizar", resultado por loja ("12 jogos", "Entre na GOG"), link para a biblioteca; pt/en pelo idioma do navegador.
- Service worker: roda os 3 leitores em paralelo, cada um isolado, envia cada resultado para `/api/import/<loja>`.
- `APP_URL` da extensão vem de `extension/config.json` no build.
- [ ] `npm run build:extension` sem erros; carregar `extension/dist` no Chromium e conferir popup e conexão com o site local; commit `feat: extensão de navegador`.
