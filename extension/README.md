# Extensão Biblioteca Global

Lê a biblioteca da GOG, Epic e Amazon Prime Gaming com o login que o usuário já tem no navegador e envia só `{ id, title, coverUrl }` de cada jogo para `POST /api/import/<loja>` do site.

## Gerar

```bash
BG_APP_URL=https://seu-site.vercel.app npm run build:extension
```

Gera `extension/dist/` (para carregar sem empacotar em `chrome://extensions` → Modo do desenvolvedor → Carregar sem compactação) e `public/extensao/biblioteca-global-extensao.zip`, que a página `/extensao` do site oferece para download. O `npm run build` do site já roda isso usando `APP_URL`.

## Como cada loja é lida

| Loja | Como | Situação |
| --- | --- | --- |
| GOG | `embed.gog.com/account/getFilteredProducts` (o mesmo que a página "Minha coleção" usa) | Formato conhecido; confirmar com conta real |
| Epic | `epicgames.com/account/v2/payment/ajaxGetOrderHistory` (histórico de pedidos, inclui jogos grátis; ignora reembolsos) | Formato conhecido; confirmar com conta real |
| Amazon | Abre `gaming.amazon.com/my-collection` numa aba em segundo plano e lê os cards | **Experimental**: seletores em `src/readers/amazon.ts` precisam ser conferidos com uma conta real |

Nenhum desses endpoints é oficial. Cada leitor é isolado: se uma loja mudar, só ela para de sincronizar e o site mostra o aviso.
