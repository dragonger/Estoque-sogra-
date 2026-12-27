# Loja online: contrato entre servidor, loja e app

Dinheiro sempre em centavos inteiros. Datas em ISO 8601. Erros: status HTTP e `{ "erro": "codigo" }`.
O app é a fonte da verdade do estoque e dos pedidos. O servidor é a fonte da verdade dos pagamentos.

## Regras
- Pedido novo não reserva nada. A vendedora aprova tudo, uma parte, ou recusa.
- Só se paga pedido `aprovado`. O valor é calculado no servidor: soma de `preco * aprovada`. Pagar online é opcional; pagar direto à vendedora continua valendo.
- Cartão é digitado na página do Mercado Pago. Número de cartão nunca passa por aqui.
- O aviso do Mercado Pago nunca é prova: o servidor sempre consulta o pagamento na API antes de marcar como pago.
- Devolução de dinheiro é feita pela vendedora no Mercado Pago. O sistema só mostra.
- A vitrine nunca mostra a quantidade exata do estoque; só quem pede mais do que tem fica sabendo quanto dá, e essas tentativas contam no limite por hora. Quem acompanha o pedido não vê nome nem telefone.

## Loja (público)
- `GET /v1/lojas/:slug` → `{ nome, vendedora, whatsapp, aberta, pagamento, sobreRetirada, sobreEntrega, itens }`
  - `pagamento`: true se dá para pagar online. `whatsapp`: DDD e número, só dígitos, ou "".
  - item `{ t:'p', id, nome, marca, tipo, desenho, foto, preco, resta }`; kit tem `t:'k'` e `itens:[{ id, nome, marca, tipo, desenho, foto, qtd }]`
  - `sobreRetirada` e `sobreEntrega`: até 80 letras, ou "". Nenhuma taxa entra no total nem no Pix.
  - o item `p` pode trazer `detalhes` (até 200 letras) e `modelo: { id, nome }` com `opcao` (até 40): cores e tamanhos do mesmo modelo. Cada opção é um item, com `id`, preço e estoque próprios; a página junta num cartão só. O pedido é sempre pelo `id` da opção.
  - `itens` já vem na ordem de mostrar: kits, depois o último cadastrado primeiro.
  - `resta`: 1, 2, 3 ou null (tem mais). `foto`: hash ou null. Item sem estoque não vem. Fechada: `itens` vazio.
- `GET /v1/lojas/:slug/fotos/:hash` → imagem
- `POST /v1/lojas/:slug/pedidos` `{ chave, nome, telefone, entrega:'retirar'|'entregar', obs, itens:[{ t, id, qtd, preco }] }` → 201 (ou 200 se repetido) `{ id, numero }`
  - `chave`: 32 hex sorteados na loja, a mesma ao reenviar. `preco`: o que a cliente viu. Até 20 por item e 40 itens.
  - erros: 409 `fechada`; 409 `falta` com `da:{ 'p:id': n }`; 409 `preco`; 400 `telefone`; 400 `dados`; 429 `muitos`
- `GET /v1/acompanhar/:id` → `{ id, loja, numero, criado, entrega, estado, motivo, reservaAte, combinado, itens, total, pagamento }`
  - `combinado`: o texto da loja sobre a retirada ou a entrega, conforme o pedido, só enquanto ele está `novo` ou `aprovado`; senão ""
  - `estado`: novo, aprovado, entregue, recusado, cancelado. item: `{ t, id, nome, tipo, desenho, qtd, aprovada, preco, itens? }`
  - `total`: centavos do que foi aprovado, ou do pedido todo se `novo`
  - `pagamento`: `{ ligado, estado:'nenhum'|'esperando'|'pago'|'devolvido'|'contestado', forma:'pix'|'cartao'|null, valor }`, mais `analise: true` se o Mercado Pago ainda analisa um cartão (não dá para cobrar de novo)
- `POST /v1/acompanhar/:id/pix` `{ email }` → `{ copiaECola, qr, expira, valor }` (`qr`: PNG em base64). Repetir devolve o mesmo Pix enquanto ele vale.
- `POST /v1/acompanhar/:id/cartao` `{}` → `{ url }` (página do Mercado Pago). Ela volta para `/:slug#pedido/:id`.
  - erros dos dois: 409 `estado` (não está aprovado); 409 `pago`; 409 `analise`; 400 `email`; 404 `pedido`; 429 `muitos` (10 cobranças por pedido em 24 h); 503 `pagamento` (desligado ou Mercado Pago fora)

## App da vendedora (cabeçalho `Authorization: Bearer slug.chave`, erro 401 `chave`)
- Código de ligação, colado uma vez no app: `https://servidor/#slug.chave`
- `GET /v1/minha` → `{ slug, nome, vendedora, whatsapp, sobreRetirada, sobreEntrega, pagamento }` (`pagamento`: o servidor tem Mercado Pago configurado)
- `PUT /v1/minha/vitrine` `{ nome, vendedora, whatsapp, aberta, pagarOnline, sobreRetirada?, sobreEntrega?, itens, livre:{ produtoId: n } }` → `{ faltam:[hash] }`
  - `itens` como em `GET /v1/lojas`, sem `resta`
- `PUT /v1/minha/fotos/:hash` corpo = bytes da imagem (até 900 kB, JPEG, PNG ou WebP; o hash é o SHA-256 dos bytes)
- `GET /v1/minha/pedidos?depois=seq` → `{ mais, pedidos:[{ seq, id, numero, criado, nome, telefone, entrega, obs, estado, itens:[{ t, id, nome, qtd, preco }] }] }` (50 por vez)
- `PUT /v1/minha/pedidos/:id` `{ estado, motivo, reservaAte, aprovadas:[n ou null por item] }` → `{ ok }`
  - o `motivo` aparece para a cliente. O app manda sempre "": o que a vendedora anota fica só no celular dela.
- `GET /v1/minha/pagamentos?depois=seq` → `{ mais, pagamentos:[{ seq, id, pedido, forma, estado:'pago'|'devolvido'|'contestado', valor, devolvido, quando }] }`
  - um pagamento que muda volta com `seq` maior; `pedido` é o `id` do pedido

## Mercado Pago
- `POST /v1/avisos/mercadopago`: aviso de pagamento
- Segredos do Worker, nunca no repositório: `MP_TOKEN` e `MP_ASSINATURA`

## Testes
`ligarServidor({ pagamento: true })` em `testes/servidor-local.mjs` liga um Mercado Pago de mentira e devolve também `pagar(pedidoId, forma)` e `devolver(pedidoId)`.
