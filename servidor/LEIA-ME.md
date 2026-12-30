# Pôr a loja online no ar

A loja roda na Cloudflare (Worker + banco D1). O Pix direto na chave da vendedora **não precisa do Mercado Pago**; ele só é usado para o cartão (e para o Pix com baixa automática). A especificação está em [CONTRATO.md](CONTRATO.md).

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

### Loja que já estava no ar (antes da conta da cliente)
O banco precisa de uma coluna nova, **antes** de publicar o código novo. Rode nesta ordem:

1. `npx wrangler d1 execute loja-meu-estoque --remote --command "ALTER TABLE pedidos ADD COLUMN conta TEXT"`
2. `npx wrangler d1 execute loja-meu-estoque --remote --file esquema.sql`
3. `npx wrangler deploy`

Se o passo 1 disser `duplicate column name`, ele já foi feito: siga para o 2.

## 2. Pix direto na chave da vendedora
Não precisa do Mercado Pago, nem de segredo nenhum. No app, em Minha loja, Pagamento, cadastre a chave em "Pix direto para você". A cliente com pedido aprovado vê o QR e o copia e cola com o valor certo. O dinheiro vai direto para essa chave: a vendedora confere no banco e toca "Recebi o Pix". Print não é prova.

A chave não vai no backup. Quem tem um pedido aprovado consegue vê-la (ela vai dentro do código Pix).

## 3. Cartão e Pix pelo Mercado Pago (se quiser)
A loja funciona sem isto. Com a chave do passo 2 cadastrada, a página oferece o Pix direto e, pelo Mercado Pago, só o cartão. Use a conta do Mercado Pago de quem vai receber o dinheiro, e confira nela as taxas.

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

## Se a chave vazar, o celular quebrar ou for trocado
Aqui "chave" é o código de ligação da loja, não a chave Pix. Crie um código novo para a mesma loja: o link das clientes, os pedidos e a vitrine ficam como estão, e o código velho para de valer na hora.

Faça num computador com o `wrangler` ligado à conta, dentro da pasta `servidor/`.

1. Veja o fim do link da loja, como `joana-a1b2c3`.
2. Se sobraram `criar-loja.sql` ou `codigo-de-ligacao.txt` de antes, apague.
3. `node criar-loja.mjs https://ENDERECO --nova-chave joana-a1b2c3`
4. `npx wrangler d1 execute loja-meu-estoque --remote --file criar-loja.sql`
5. No app, em Minha loja, cole o conteúdo de `codigo-de-ligacao.txt` em "Código novo" e toque "Ligar de novo". Num celular novo, é o mesmo caminho do passo 7 da seção 1.
6. Apague `criar-loja.sql` e `codigo-de-ligacao.txt`.

Se o app continuar recusando o código, confira se o fim do link no passo 3 estava escrito certo: com o nome errado, o passo 4 não muda nada.
