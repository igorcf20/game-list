# Biblioteca Global: design do MVP

Versão editável: [Claude Doc](https://claude.ai/artifact/AVjPA3v9ZaBRxLDJjScCKa). Aprovado por Igor em 2026-11-29.

## Objetivo

Um site aberto onde qualquer jogador vê, numa lista só, todos os jogos que tem e em qual loja cada um está.
A importação é automática: o usuário conecta a Steam pelo site e sincroniza GOG, Epic e Amazon Prime Gaming
com uma extensão de navegador. O sistema só lista. Não abre, não instala e não compra jogos.

## Metas e limites

**Metas do MVP**

- Criar conta no site e ver a própria biblioteca unificada.
- Steam importada automaticamente pela API oficial.
- GOG, Epic e Amazon importadas automaticamente pela extensão, com um clique em "sincronizar".
- Cada jogo aparece uma vez, com capa, e com as lojas onde o usuário o tem.
- Busca por nome e filtro por loja.

**Fora do MVP:** Xbox, PlayStation, EA, Ubisoft, Battle.net (fase 2, app de desktop); abrir/instalar jogos,
tempo de jogo, conquistas, social, lista de desejos; app de celular.

**Fracasso mesmo funcionando:** guardar senha ou token das lojas no servidor; o mesmo jogo repetido por
diferença de nome entre lojas; uma loja parar de sincronizar sem o usuário perceber.

## Abordagens

| Abordagem | Decisão |
| --- | --- |
| Site + Steam (API oficial) + extensão de navegador para GOG/Epic/Amazon | **MVP** |
| App de desktop (estilo Playnite) | Fase 2 |
| Ler e-mails de compra (Gmail) | Descartada: perde jogos grátis/Prime, exige auditoria do Google |
| Login das lojas no servidor | Descartada: guarda tokens de terceiros, risco com termos de uso |
| Só Steam + cadastro manual | Descartada: Igor quer importação automática |

## Como funciona

- O **site** mostra a lista unificada (busca, filtro por loja) e faz login com a conta Steam (OpenID).
- A **API e banco** guardam jogos e lojas de cada conta. Nenhum token de GOG, Epic ou Amazon.
- A **Steam Web API** fornece os jogos da conta Steam. A **IGDB** fornece capas e nomes para casar jogos.
- A **extensão** (Chrome e Firefox, Manifest V3) lê a biblioteca de GOG, Epic e Amazon usando a sessão que o
  usuário já tem aberta e envia só nome, loja e identificador de cada jogo.

Fluxo: entra com a Steam → biblioteca Steam aparece (perfil precisa ter jogos visíveis; o site avisa) →
instala a extensão e liga à conta → clica em "sincronizar" (abre login da loja se preciso) → vê tudo junto.

Regras: jogos iguais em lojas diferentes viram um só (IGDB, senão nome normalizado); cada loja mostra a data
da última sincronização e um aviso quando falha; Steam sincroniza sozinha uma vez por dia.

## Dados, privacidade e riscos

Guardamos: conta, SteamID e, por jogo, nome, loja, id na loja, vínculo IGDB. O usuário pode apagar tudo.

| Risco | Como lidamos |
| --- | --- |
| Loja muda página/endpoint | Um leitor por loja, isolado; teste diário; aviso ao usuário |
| Termos de uso | Extensão só lê dados do próprio usuário na sessão dele |
| Revisão da Chrome Web Store | Permissões mínimas; política de privacidade clara |
| Perfil Steam privado | Site explica como deixar os jogos visíveis |
| Nomes diferentes entre lojas | Casamento pela IGDB; usuário pode juntar/separar |

## Tecnologia (escolha do Claude, pode trocar)

Next.js + TypeScript, PostgreSQL, login Steam via OpenID; extensão em TypeScript (Manifest V3); IGDB;
Vercel + Postgres gerenciado. Ordem: site com Steam → extensão GOG → Epic → Amazon.

Idiomas: português e inglês desde o lançamento (decidido por Igor em 2026-11-30).
