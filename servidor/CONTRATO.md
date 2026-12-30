# Loja online: contrato entre servidor, loja e app

Dinheiro sempre em centavos inteiros. Datas em ISO 8601. Erros: status HTTP e `{ "erro": "codigo" }`.
O app é a fonte da verdade do estoque e dos pedidos. O servidor é a fonte da verdade dos pagamentos pelo Mercado Pago; no Pix direto, quem diz que o dinheiro entrou é a vendedora.

## Regras
- Pedido novo não reserva nada. A vendedora aprova tudo, uma parte, ou recusa.
- Só se paga pedido `aprovado`. O valor é calculado no servidor: soma de `preco * aprovada`. Pagar online é opcional; pagar direto à vendedora continua valendo.
- Cartão é digitado na página do Mercado Pago. Número de cartão nunca passa por aqui.
- O aviso do Mercado Pago nunca é prova: o servidor sempre consulta o pagamento na API antes de marcar como pago.
- Devolução de dinheiro é feita pela vendedora: no Mercado Pago, ou pelo Pix no banco se veio direto. O sistema só mostra.
- Pix direto: o dinheiro vai para a chave da vendedora, sem Mercado Pago. Ela confere no banco e marca no app. A chave só sai para a dona (`GET /v1/minha`) e dentro do copia e cola de um pedido aprovado.
- A vitrine nunca mostra a quantidade exata do estoque; só quem pede mais do que tem fica sabendo quanto dá, e essas tentativas contam no limite por hora. Quem acompanha o pedido não vê nome nem telefone.

## Loja (público)
- `GET /v1/lojas/:slug` → `{ nome, vendedora, whatsapp, aberta, pagamento, pixDireto, sobreRetirada, sobreEntrega, itens }`
  - `pagamento`: true se dá para pagar online pelo Mercado Pago. `pixDireto`: true se há chave Pix cadastrada (a chave nunca vem aqui). `whatsapp`: DDD e número, só dígitos, ou "".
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
  - `pagamento.direto`: `{ copiaECola, valor, nome }` ou null. Só com pedido `aprovado`, total maior que 0, chave cadastrada, `pagoDireto` 0, nenhum pagamento `pago` ou `contestado` registrado (nem menor que o total) e nenhum cartão em análise. Não depende do Mercado Pago. Pagamento `devolvido` não esconde: a página mostra o aviso e o Pix direto.
  - na página: pedido `recusado` ou `cancelado` com `pago` avisa que o dinheiro precisa voltar; cartão `esperando` aparece junto do Pix direto como aviso para não pagar de novo.
  - com `pagoDireto` maior que 0: `estado:'pago'`, `forma:'pix'`, `valor` = `pagoDireto` mais o pago pelo Mercado Pago, `direto: null`. Contestado continua com prioridade.
- `POST /v1/acompanhar/:id/pix` `{ email }` → `{ copiaECola, qr, expira, valor }` (`qr`: PNG em base64). Repetir devolve o mesmo Pix enquanto ele vale.
  - com a chave cadastrada não nasce Pix novo pelo Mercado Pago, e o que estiver aberto é encerrado quando a cliente abre o acompanhamento (e pela rotina). Se já tiver sido pago, o pagamento é registrado.
- `POST /v1/acompanhar/:id/cartao` `{}` → `{ url }` (página do Mercado Pago). Ela volta para `/:slug#pedido/:id`.
  - erros dos dois: 409 `estado` (não está aprovado; no `/pix`, também quando há chave Pix direta cadastrada); 409 `pago` (também com `pagoDireto`); 409 `analise`; 400 `email`; 404 `pedido`; 429 `muitos` (10 cobranças por pedido em 24 h); 503 `pagamento` (desligado ou Mercado Pago fora)

## App da vendedora (cabeçalho `Authorization: Bearer slug.chave`, erro 401 `chave`)
- Código de ligação, colado uma vez no app: `https://servidor/#slug.chave`
- `GET /v1/minha` → `{ slug, nome, vendedora, whatsapp, sobreRetirada, sobreEntrega, pagamento, pix }` (`pagamento`: o servidor tem Mercado Pago configurado; `pix`: a chave cadastrada ou null)
- `PUT /v1/minha/vitrine` `{ nome, vendedora, whatsapp, aberta, pagarOnline, sobreRetirada?, sobreEntrega?, pix?, itens, livre:{ produtoId: n } }` → `{ faltam:[hash] }`
  - `itens` como em `GET /v1/lojas`, sem `resta`
  - `pix`: null (ou ausente, que vale o mesmo) ou `{ chave, nome, cidade }`, senão 400 `pix`. `chave` já normalizada: CPF (11 dígitos), CNPJ (14), celular (`+55` com DDD), e-mail minúsculo (até 77) ou aleatória (UUID minúsculo com hífens). `nome` de 1 a 25 e `cidade` de 1 a 15, só ASCII imprimível.
- `PUT /v1/minha/fotos/:hash` corpo = bytes da imagem (até 900 kB, JPEG, PNG ou WebP; o hash é o SHA-256 dos bytes)
- `GET /v1/minha/pedidos?depois=seq` → `{ mais, pedidos:[{ seq, id, numero, criado, nome, telefone, entrega, obs, estado, pagoDireto, itens:[{ t, id, nome, qtd, preco }] }] }` (50 por vez)
- `PUT /v1/minha/pedidos/:id` `{ estado, motivo, reservaAte, aprovadas:[n ou null por item], pagoDireto? }` → `{ ok }`
  - `pagoDireto`: centavos recebidos direto, inteiro de 0 a 1e9; ausente = 0. Maior que 0 encerra as cobranças abertas do Mercado Pago.
  - o `motivo` aparece para a cliente. O app manda sempre "": o que a vendedora anota fica só no celular dela.
- `GET /v1/minha/pagamentos?depois=seq` → `{ mais, pagamentos:[{ seq, id, pedido, forma, estado:'pago'|'devolvido'|'contestado', valor, devolvido, quando }] }`
  - um pagamento que muda volta com `seq` maior; `pedido` é o `id` do pedido

## Copia e cola do Pix direto
BR Code estático, montado no servidor. Cada campo é ID, tamanho com 2 dígitos e valor: `00`=01; `26`={`00`=br.gov.bcb.pix, `01`=chave}; `52`=0000; `53`=986; `54`=valor (`219.00`); `58`=BR; `59`=nome; `60`=cidade; `62`={`05`=PEDIDO1001}; `63`=CRC16-CCITT (polinômio 0x1021, inicial 0xFFFF, 4 hex maiúsculos, calculado incluindo `6304`).
A página desenha o QR ali mesmo (`loja/a/qr.js`: modo byte, correção M, até a versão 15, 412 bytes).

## Mercado Pago
- `POST /v1/avisos/mercadopago`: aviso de pagamento
- Segredos do Worker, nunca no repositório: `MP_TOKEN` e `MP_ASSINATURA`

## Testes
`ligarServidor({ pagamento: true })` em `testes/servidor-local.mjs` liga um Mercado Pago de mentira e devolve também `pagar(pedidoId, forma)` e `devolver(pedidoId)`.
