# Pôr a loja online no ar

A loja roda na Cloudflare (Worker + banco D1). O pagamento usa o Mercado Pago. A especificação está em [CONTRATO.md](CONTRATO.md).

Rode um comando por vez, dentro da pasta `servidor/`.

## 1. Loja
1. Crie uma conta em https://dash.cloudflare.com e rode `npx wrangler login`.
2. `npx wrangler d1 create loja-meu-estoque`. Copie o `database_id` que aparecer para a linha `d1_databases` de `wrangler.jsonc`.
3. `npx wrangler d1 execute loja-meu-estoque --remote --file esquema.sql`
4. `npx wrangler deploy`. No fim aparece o endereço da loja, que começa com `https://`.
5. `node criar-loja.mjs https://ENDERECO joana "Loja da Joana" Joana`, trocando pelo endereço, o apelido do link, o nome da loja e o da vendedora.
6. `npx wrangler d1 execute loja-meu-estoque --remote --file criar-loja.sql`
7. No app: Pedidos, "Loja online: ligar", e cole o conteúdo de `codigo-de-ligacao.txt`. Esse código dá acesso aos pedidos: não mande para mais ninguém. Depois de ligar, apague `criar-loja.sql` e `codigo-de-ligacao.txt`.

A loja começa fechada. Ela abre em Pedidos, Minha loja.

## 2. Pix e cartão (se quiser)
A loja funciona sem isto. Use a conta do Mercado Pago de quem vai receber o dinheiro, e confira nela as taxas.

1. Cadastre uma chave Pix na conta.
2. Crie uma aplicação em https://www.mercadopago.com.br/developers/panel/app
3. Em Webhooks, use o endereço `https://ENDERECO/v1/avisos/mercadopago` e marque **Order (Mercado Pago)** e **Pagamentos**.
4. Grave os três segredos. Cada comando pede o valor na hora; não escreva nenhum deles em arquivo ou conversa:
   - `npx wrangler secret put MP_TOKEN` (Access Token)
   - `npx wrangler secret put MP_ASSINATURA` (assinatura secreta dos Webhooks)
   - `npx wrangler secret put MP_LOJA` (o fim do link da loja, como `joana-a1b2c3`)
5. Comece com as credenciais e o usuário de teste. Só depois troque pelas de produção e faça um Pix e um cartão de valor baixo, com devolução.
6. No app, em Minha loja, ligue "Aceitar Pix e cartão".

### Conferir no teste
Ainda não foi visto funcionando com o Mercado Pago de verdade:
- A página do cartão não deve oferecer Pix, boleto nem lotérica. O saldo do Mercado Pago aparece e não pode ser tirado.
- Depois de pagar com cartão, a volta deve abrir o pedido certo.
- "Simular notificação" deve responder 200. Com 401, a assinatura está errada. Com 503, falta um segredo ou o Mercado Pago não respondeu.
- Trocar de cartão para Pix deve fechar o link do cartão.
- Uma devolução feita no Mercado Pago deve aparecer no app.

## Se a chave vazar
Crie outra loja com `criar-loja.mjs`, desligue a antiga no app e ligue com o código novo. O link muda.
