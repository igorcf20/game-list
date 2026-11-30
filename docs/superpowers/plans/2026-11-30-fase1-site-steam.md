# Fase 1: site + Steam — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Um site onde o usuário entra com a conta Steam e vê sua biblioteca Steam numa lista com busca, filtro por loja e status de sincronização, já com o modelo de dados pronto para várias lojas.

**Architecture:** App Next.js (App Router) com rotas de API no mesmo projeto. PostgreSQL via Prisma. Login Steam por OpenID 2.0 verificado no servidor; sessão em cookie criptografado. Clientes externos (Steam OpenID, Steam Web API) recebem `fetch` por parâmetro para serem testáveis sem rede.

**Tech Stack:** Next.js 15, TypeScript (strict), Prisma + PostgreSQL 16, iron-session, Vitest, Tailwind CSS.

**Spec:** `docs/superpowers/specs/2026-11-30-biblioteca-global-design.md`

**Fora deste plano:** extensão de navegador (GOG/Epic/Amazon) e casamento pela IGDB. Ficam para o plano da fase 2, que reaproveita `Store`, `LibraryEntry` e `StoreSync` daqui. Nesta fase o casamento é só por `normalizeTitle`.

## Global Constraints

- O servidor nunca guarda senha nem token de login de nenhuma loja. A única credencial guardada é a `STEAM_API_KEY` do próprio site (variável de ambiente).
- Lojas suportadas no modelo: `STEAM`, `GOG`, `EPIC`, `AMAZON` (enum `Store`).
- Cada jogo aparece uma vez na lista, com selos das lojas onde o usuário o tem.
- Cada loja mostra a data da última sincronização e um aviso quando falhou.
- Steam sincroniza sozinha uma vez por dia.
- O usuário pode apagar a conta e todos os dados.
- Interface em português do Brasil (`pt`) e inglês (`en`). Idioma: cookie `lang` se existir, senão `Accept-Language` (começa com `pt` → `pt`, senão `en`). Todo texto visível vem de `src/i18n/messages.ts`.
- Variáveis de ambiente: `DATABASE_URL`, `STEAM_API_KEY`, `SESSION_SECRET` (≥ 32 caracteres), `APP_URL`, `CRON_SECRET`.

## Review Focus

1. **Perfil Steam privado:** a Steam responde `{"response":{}}` sem `games`. Esperado: status `PRIVATE` e aviso explicando como deixar os jogos visíveis, nunca "0 jogos" silencioso. Teste na Task 3 e na Task 5.
2. **Asserção OpenID forjada:** `claimed_id` de outro domínio, ou `check_authentication` retornando `is_valid:false`. Esperado: login recusado. Teste na Task 2.
3. **Nomes com ™, ®, dois-pontos e caixa diferente** (`"DOOM®"` e `"Doom"`). Esperado: mesmo `normalizedTitle`. Teste na Task 1.
4. **Steam fora do ar ou HTTP 429/5xx.** Esperado: `StoreSync.status = ERROR`, biblioteca anterior preservada, aviso na tela. Teste na Task 4.
5. **Biblioteca grande (5.000 jogos) e jogo removido da conta.** Esperado: sincronização em lotes sem estourar tempo, e entrada removida some da lista. Teste na Task 4.

---

## Estrutura de arquivos

```
prisma/schema.prisma            modelo de dados
src/lib/db.ts                   cliente Prisma único
src/lib/titles.ts               normalizeTitle
src/lib/session.ts              sessão (iron-session)
src/lib/steam/openid.ts         login Steam OpenID
src/lib/steam/library.ts        Steam Web API GetOwnedGames
src/lib/sync/steam-sync.ts      grava biblioteca Steam no banco
src/lib/library/query.ts        monta a lista unificada + filtro
src/i18n/messages.ts            textos pt e en
src/i18n/locale.ts              escolhe o idioma
src/app/page.tsx                página inicial (Entrar com Steam)
src/app/biblioteca/page.tsx     lista unificada
src/app/api/auth/steam/route.ts            redireciona para a Steam
src/app/api/auth/steam/callback/route.ts   valida e cria sessão
src/app/api/auth/logout/route.ts
src/app/api/sync/steam/route.ts            sincronizar agora
src/app/api/cron/steam-sync/route.ts       sincronização diária
src/app/api/account/route.ts               apagar conta
vercel.json                     agenda do cron
tests/**                        Vitest, espelhando src/
```

---

### Task 1: Projeto, modelo de dados e `normalizeTitle`

**Files:**
- Create: projeto Next.js (`create-next-app` com TypeScript, App Router, Tailwind, `src/`), `vitest.config.ts`, `prisma/schema.prisma`, `src/lib/db.ts`, `src/lib/titles.ts`, `.env.example`
- Test: `tests/lib/titles.test.ts`

**Interfaces:**
- Produces:
  - `normalizeTitle(title: string): string`
  - Prisma: `enum Store { STEAM GOG EPIC AMAZON }`, `enum SyncStatus { OK PRIVATE ERROR }`
  - `model User { id String @id @default(cuid()); steamId String @unique; displayName String; avatarUrl String?; createdAt DateTime @default(now()) }`
  - `model LibraryEntry { id; userId; store Store; storeGameId String; title String; normalizedTitle String; coverUrl String?; addedAt DateTime @default(now()); @@unique([userId, store, storeGameId]); @@index([userId, normalizedTitle]) }` com `onDelete: Cascade` para `User`
  - `model StoreSync { userId; store Store; status SyncStatus; lastSyncedAt DateTime; lastError String?; gameCount Int; @@id([userId, store]) }` com `onDelete: Cascade`
  - `db` exportado de `src/lib/db.ts` (singleton, reaproveitado em dev)

- [ ] **Step 1: Criar o projeto e instalar dependências**

Run: `npx create-next-app@15 . --ts --app --tailwind --src-dir --eslint --use-npm --no-import-alias` e `npm i prisma @prisma/client iron-session && npm i -D vitest`
Adicionar `"test": "vitest run"` ao `package.json`. Copiar a lista de variáveis de Global Constraints para `.env.example`.

- [ ] **Step 2: Escrever o teste que falha**

```ts
// tests/lib/titles.test.ts
import { normalizeTitle } from '@/lib/titles';
test('ignora marcas, pontuação e caixa', () => {
  expect(normalizeTitle('DOOM®')).toBe(normalizeTitle('Doom'));
  expect(normalizeTitle('The Witcher® 3: Wild Hunt')).toBe('the witcher 3 wild hunt');
  expect(normalizeTitle('Hades™')).toBe('hades');
});
test('normaliza acentos e espaços', () => {
  expect(normalizeTitle('  Pokémon   Legends ')).toBe('pokemon legends');
});
test('não junta jogos diferentes', () => {
  expect(normalizeTitle('Hades II')).not.toBe(normalizeTitle('Hades'));
});
```

- [ ] **Step 3: Rodar e ver falhar** — `npm test -- tests/lib/titles.test.ts` → FAIL (módulo não existe)

- [ ] **Step 4: Implementar `normalizeTitle` em `src/lib/titles.ts`**

NFD + remover diacríticos, minúsculas, remover `™ ® ©`, trocar tudo que não for letra/dígito por espaço, colapsar espaços, `trim`.

- [ ] **Step 5: Escrever `prisma/schema.prisma` e `src/lib/db.ts`** conforme Interfaces. Run: `npx prisma migrate dev --name init` contra um Postgres local → migração criada sem erro.

- [ ] **Step 6: Rodar** `npm test` → PASS

- [ ] **Step 7: Commit** — `git commit -m "feat: projeto Next.js, modelo de dados e normalizeTitle"`

---

### Task 2: Login com a Steam (OpenID) e sessão

**Files:**
- Create: `src/lib/steam/openid.ts`, `src/lib/session.ts`, `src/app/api/auth/steam/route.ts`, `src/app/api/auth/steam/callback/route.ts`, `src/app/api/auth/logout/route.ts`
- Test: `tests/lib/steam/openid.test.ts`

**Interfaces:**
- Consumes: `db`, `User` (Task 1)
- Produces:
  - `buildSteamLoginUrl(returnTo: string, realm: string): string`
  - `verifySteamAssertion(params: URLSearchParams, fetchFn: typeof fetch): Promise<string | null>` — retorna o SteamID64 ou `null`
  - `getSession(): Promise<{ userId?: string }>` e `requireUser(): Promise<User>` (redireciona para `/` sem sessão) em `src/lib/session.ts`

- [ ] **Step 1: Escrever os testes que falham**

```ts
test('URL de login aponta para a Steam com identifier_select', () => {
  const url = new URL(buildSteamLoginUrl('https://app/api/auth/steam/callback', 'https://app'));
  expect(url.origin + url.pathname).toBe('https://steamcommunity.com/openid/login');
  expect(url.searchParams.get('openid.mode')).toBe('checkid_setup');
  expect(url.searchParams.get('openid.claimed_id')).toBe('http://specs.openid.net/auth/2.0/identifier_select');
  expect(url.searchParams.get('openid.return_to')).toBe('https://app/api/auth/steam/callback');
});
test('aceita asserção válida e devolve o SteamID', async () => {
  const fetchFn = vi.fn().mockResolvedValue(new Response('ns:http://specs.openid.net/auth/2.0\nis_valid:true\n'));
  const p = new URLSearchParams({ 'openid.mode': 'id_res', 'openid.claimed_id': 'https://steamcommunity.com/openid/id/76561197960435530' });
  expect(await verifySteamAssertion(p, fetchFn)).toBe('76561197960435530');
  expect(fetchFn.mock.calls[0][1].body.toString()).toContain('openid.mode=check_authentication');
});
test('recusa is_valid:false', async () => { /* mesma asserção, resposta is_valid:false → null */ });
test('recusa claimed_id de outro domínio sem chamar a Steam', async () => {
  /* claimed_id 'https://evil.example/openid/id/7656…' → null e fetchFn não chamado */
});
```

- [ ] **Step 2: Rodar e ver falhar** — `npm test -- tests/lib/steam/openid.test.ts` → FAIL

- [ ] **Step 3: Implementar `openid.ts`**

`claimed_id` deve casar `^https://steamcommunity\.com/openid/id/(\d{17})$`. A verificação faz POST para `https://steamcommunity.com/openid/login` com todos os parâmetros recebidos e `openid.mode=check_authentication`, e só aceita se a resposta contiver a linha `is_valid:true`.

- [ ] **Step 4: Implementar sessão e rotas.** `session.ts` com iron-session, cookie `bg_session`, `httpOnly`, `secure` em produção, senha `SESSION_SECRET`. Callback: verifica, busca nome e avatar via `ISteamUser/GetPlayerSummaries/v2`, faz upsert do `User` por `steamId`, grava `userId` na sessão e redireciona para `/biblioteca`; falha → `/?erro=login`. Logout destrói a sessão e redireciona para `/`.

- [ ] **Step 5: Rodar** `npm test` → PASS

- [ ] **Step 6: Commit** — `git commit -m "feat: login com Steam via OpenID"`

---

### Task 3: Cliente da biblioteca Steam

**Files:**
- Create: `src/lib/steam/library.ts`
- Test: `tests/lib/steam/library.test.ts`

**Interfaces:**
- Produces:
  - `type SteamGame = { appId: number; title: string; coverUrl: string }`
  - `type SteamLibraryResult = { status: 'OK'; games: SteamGame[] } | { status: 'PRIVATE' } | { status: 'ERROR'; error: string }`
  - `fetchSteamOwnedGames(steamId: string, apiKey: string, fetchFn: typeof fetch): Promise<SteamLibraryResult>`

- [ ] **Step 1: Escrever os testes que falham**

```ts
test('lista jogos com capa', async () => {
  const body = { response: { game_count: 1, games: [{ appid: 620, name: 'Portal 2' }] } };
  const r = await fetchSteamOwnedGames('7656…', 'KEY', vi.fn().mockResolvedValue(Response.json(body)));
  expect(r).toEqual({ status: 'OK', games: [{ appId: 620, title: 'Portal 2',
    coverUrl: 'https://cdn.cloudflare.steamstatic.com/steam/apps/620/library_600x900.jpg' }] });
});
test('perfil privado vira PRIVATE', async () => {
  const r = await fetchSteamOwnedGames('7656…', 'KEY', vi.fn().mockResolvedValue(Response.json({ response: {} })));
  expect(r).toEqual({ status: 'PRIVATE' });
});
test('conta sem jogos e pública vira OK vazio', async () => {
  /* { response: { game_count: 0 } } → { status: 'OK', games: [] } */
});
test('HTTP 429 ou 500 vira ERROR com o código', async () => {
  /* new Response('', { status: 429 }) → { status: 'ERROR', error: 'HTTP 429' } */
});
test('chama a URL com include_appinfo e include_played_free_games', async () => {
  /* conferir searchParams da URL chamada: steamid, key, include_appinfo=1, include_played_free_games=1, format=json */
});
```

- [ ] **Step 2: Rodar e ver falhar** → FAIL

- [ ] **Step 3: Implementar** contra `https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/`. Erro de rede (exceção do `fetch`) também vira `ERROR`.

- [ ] **Step 4: Rodar** → PASS

- [ ] **Step 5: Commit** — `git commit -m "feat: cliente da biblioteca Steam"`

---

### Task 4: Sincronização Steam no banco

**Files:**
- Create: `src/lib/sync/steam-sync.ts`, `src/app/api/sync/steam/route.ts`
- Test: `tests/lib/sync/steam-sync.test.ts` (Postgres de teste via `DATABASE_URL` de teste; limpar tabelas em `beforeEach`)

**Interfaces:**
- Consumes: `fetchSteamOwnedGames`, `SteamLibraryResult` (Task 3), `normalizeTitle`, `db` (Task 1)
- Produces: `syncSteamLibrary(userId: string, fetchLibrary: (steamId: string) => Promise<SteamLibraryResult>): Promise<{ status: SyncStatus; gameCount: number }>`

- [ ] **Step 1: Escrever os testes que falham**

```ts
test('OK grava jogos e StoreSync', async () => {
  // fetchLibrary devolve 2 jogos → 2 LibraryEntry com store STEAM, storeGameId '620', normalizedTitle preenchido
  // StoreSync { status: 'OK', gameCount: 2, lastError: null }
});
test('rodar duas vezes não duplica', async () => { /* mesmo resultado 2x → ainda 2 entradas */ });
test('jogo que saiu da conta é removido', async () => { /* 1ª com [620, 400], 2ª com [620] → só 620 */ });
test('ERROR mantém a biblioteca anterior', async () => {
  // 1ª OK com 2 jogos, 2ª { status: 'ERROR', error: 'HTTP 503' } → ainda 2 entradas;
  // StoreSync.status ERROR, lastError 'HTTP 503', gameCount 2
});
test('PRIVATE mantém a biblioteca anterior e marca PRIVATE', async () => { /* análogo */ });
test('5.000 jogos em menos de 10 s', async () => { /* gerar 5000 SteamGame; medir */ }, 20_000);
test('não mexe em entradas de outras lojas', async () => { /* LibraryEntry GOG pré-existente continua */ });
```

- [ ] **Step 2: Rodar e ver falhar** → FAIL

- [ ] **Step 3: Implementar `syncSteamLibrary`** numa transação: em `OK`, `createMany({ skipDuplicates: true })` em lotes de 1.000, `updateMany` de título/capa só quando mudou, `deleteMany` das entradas `STEAM` do usuário cujo `storeGameId` não veio; sempre upsert de `StoreSync` (`lastSyncedAt = now`). Em `PRIVATE`/`ERROR`, só o `StoreSync` muda.

- [ ] **Step 4: Rota `POST /api/sync/steam`:** exige sessão (`requireUser`), chama `syncSteamLibrary` com `fetchSteamOwnedGames(…, process.env.STEAM_API_KEY, fetch)` e devolve o resultado em JSON. O callback de login (Task 2) também chama a sincronização na primeira entrada.

- [ ] **Step 5: Rodar** `npm test` → PASS

- [ ] **Step 6: Commit** — `git commit -m "feat: sincronização da biblioteca Steam"`

---

### Task 5: Página da biblioteca unificada

**Files:**
- Create: `src/lib/library/query.ts`, `src/i18n/messages.ts`, `src/i18n/locale.ts`, `src/app/biblioteca/page.tsx` (+ componentes em `src/app/biblioteca/`), `src/app/page.tsx`
- Test: `tests/lib/library/query.test.ts`, `tests/i18n/locale.test.ts`

**Interfaces:**
- Consumes: `LibraryEntry`, `StoreSync`, `requireUser`, `normalizeTitle`
- Produces:
  - `type UnifiedGame = { key: string; title: string; coverUrl: string | null; stores: Store[] }`
  - `unifyEntries(entries: LibraryEntry[]): UnifiedGame[]` — agrupa por `normalizedTitle`, ordena por título
  - `filterGames(games: UnifiedGame[], opts: { query?: string; store?: Store }): UnifiedGame[]`
  - `type Locale = 'pt' | 'en'`; `messages: Record<Locale, Messages>` (mesmas chaves nos dois); `pickLocale(cookie: string | undefined, acceptLanguage: string | null): Locale`

- [ ] **Step 1: Escrever os testes que falham**

```ts
test('mesmo jogo em duas lojas vira um item com dois selos', () => {
  const g = unifyEntries([entry('STEAM', 'DOOM®'), entry('GOG', 'Doom')]);
  expect(g).toHaveLength(1);
  expect(g[0].stores.sort()).toEqual(['GOG', 'STEAM']);
});
test('busca ignora caixa e acento', () => {
  expect(filterGames(unifyEntries([entry('STEAM', 'Pokémon Legends')]), { query: 'pokemon' })).toHaveLength(1);
});
test('filtro por loja', () => { /* 2 jogos, um só GOG → store 'STEAM' devolve 1 */ });
test('lista vazia não quebra', () => { expect(unifyEntries([])).toEqual([]); });
// tests/i18n/locale.test.ts
test('cookie vence o navegador', () => { expect(pickLocale('en', 'pt-BR,pt;q=0.9')).toBe('en'); });
test('navegador em português vira pt', () => { expect(pickLocale(undefined, 'pt-BR,pt;q=0.9')).toBe('pt'); });
test('outros idiomas e ausência viram en', () => {
  expect(pickLocale(undefined, 'fr-FR')).toBe('en'); expect(pickLocale(undefined, null)).toBe('en');
});
test('pt e en têm as mesmas chaves', () => {
  expect(Object.keys(messages.en).sort()).toEqual(Object.keys(messages.pt).sort());
});
```

- [ ] **Step 2: Rodar e ver falhar** → FAIL

- [ ] **Step 3: Implementar `query.ts`.** Capa do item: a primeira não nula entre as entradas.

- [ ] **Step 4: Implementar as páginas.**
  - `/`: título, uma frase explicando o site, botão "Entrar com Steam" (link para `/api/auth/steam`); com sessão, redireciona para `/biblioteca`; mostra erro se `?erro=login`.
  - `/biblioteca`: grade de capas com título e selos de loja; campo de busca e filtro por loja via `searchParams` (`?q=`, `?loja=`); barra por loja com "Sincronizado em <data>" (data no formato do idioma) ou aviso. Textos fixos (pt / en):
    - PRIVATE: "Seu perfil Steam está com os jogos ocultos. Em Steam → Perfil → Editar perfil → Privacidade, deixe "Detalhes de jogos" como Público e sincronize de novo." / "Your Steam profile hides your games. In Steam → Profile → Edit Profile → Privacy Settings, set "Game details" to Public and sync again."
    - ERROR: "Não conseguimos sincronizar a Steam agora. Mostramos a última lista salva." / "We couldn't sync Steam right now. Showing your last saved list."
    - Lista vazia: "Nenhum jogo encontrado." / "No games found."
  - Botão "Sincronizar Steam" (chama `POST /api/sync/steam` e recarrega), botão "Sair", e seletor PT | EN no topo que grava o cookie `lang`.

- [ ] **Step 5: Rodar** `npm test` e `npm run build` → PASS e build sem erros. Abrir `/biblioteca` localmente com dados semeados e conferir aviso PRIVATE, busca e filtro.

- [ ] **Step 6: Commit** — `git commit -m "feat: página da biblioteca unificada"`

---

### Task 6: Sincronização diária e apagar conta

**Files:**
- Create: `src/app/api/cron/steam-sync/route.ts`, `src/app/api/account/route.ts`, `vercel.json`
- Test: `tests/app/cron-and-account.test.ts`

**Interfaces:**
- Consumes: `syncSteamLibrary`, `fetchSteamOwnedGames`, `requireUser`, `db`
- Produces: `GET /api/cron/steam-sync` (exige `Authorization: Bearer ${CRON_SECRET}`), `DELETE /api/account`

- [ ] **Step 1: Escrever os testes que falham**

```ts
test('cron sem o segredo devolve 401', async () => { /* GET sem header → 401 */ });
test('cron sincroniza quem não sincroniza há mais de 24 h', async () => {
  // 2 usuários: StoreSync STEAM de 30 h atrás e de 1 h atrás → só o primeiro é sincronizado
});
test('apagar conta remove usuário, entradas e StoreSync e encerra a sessão', async () => { /* contagens zeradas */ });
```

- [ ] **Step 2: Rodar e ver falhar** → FAIL

- [ ] **Step 3: Implementar.** Cron processa no máximo 200 usuários por execução, os mais antigos primeiro, um de cada vez. `vercel.json`: `{"crons":[{"path":"/api/cron/steam-sync","schedule":"0 6 * * *"}]}`. Apagar conta: `db.user.delete` (cascade) + destruir sessão. Na `/biblioteca`, link "Apagar minha conta" com confirmação.

- [ ] **Step 4: Rodar** `npm test` → PASS

- [ ] **Step 5: Commit** — `git commit -m "feat: sincronização diária e exclusão de conta"`
