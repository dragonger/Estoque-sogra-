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
  - Telefone em qualquer entrada (`telefone`, `whatsapp`): o servidor tira tudo que não é dígito, o zero antes do DDD e o `55` do país (este só quando sobram 10 ou 11 dígitos, sem contar um zero antes do DDD; o DDD 55 continua valendo). Guarda DDD e número.
  - item `{ t:'p', id, nome, marca, tipo, desenho, foto, preco, resta }`; kit tem `t:'k'` e `itens:[{ id, nome, marca, tipo, desenho, foto, qtd }]`
  - `sobreRetirada` e `sobreEntrega`: até 80 letras, ou "". Nenhuma taxa entra no total nem no Pix.
  - o item `p` pode trazer `detalhes` (até 200 letras) e `modelo: { id, nome }` com `opcao` (até 40): cores e tamanhos do mesmo modelo. Cada opção é um item, com `id`, preço e estoque próprios; a página junta num cartão só. O pedido é sempre pelo `id` da opção.
  - `itens` já vem na ordem de mostrar: kits, depois as peças com foto, depois as sem foto; em cada grupo, o mais novo primeiro. O cartão de um modelo usa a primeira opção da lista.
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

## Conta da cliente (opcional, sem senha)
- Conta criada na página é **não confirmada**: só mostra os pedidos que aquela conta fez (e os que o próprio aparelho já conhecia, do mesmo número). Digitar o número de outra pessoa nunca mostra pedido dela.
- Conta aberta pelo link que a vendedora manda ao número cadastrado é **confirmada**: uma por número em cada loja. Ela mostra os pedidos feitos nela e todos os da loja com aquele número (também os de conta não confirmada e os feitos depois sem conta). Isso é só na leitura: nenhum pedido nem aparelho de outra conta passa para ela.
- Cookie `conta_<slug>`: 64 hex, `HttpOnly; Secure; SameSite=Lax; Path=/`, 400 dias, renovado no `GET` quando o último uso tem mais de 1 dia. No banco fica só o SHA-256. O segredo nunca vem em JSON. No máximo 10 aparelhos por conta (sai o mais antigo).
- Toda escrita da conta recusa `Origin` de outro endereço ou `null`: 403 `origem`. O pedido nunca é barrado: com `Origin` assim, o cookie é ignorado e ele é criado sem conta. Respostas com `cache-control: no-store`.

Rotas, todas em `/v1/lojas/:slug` (funcionam com a loja fechada; loja que não existe: 404 `loja`):
- `POST /conta` `{ nome, telefone, pedidos?:[id] }` → 201 Conta e o cookie. `pedidos` (até 30): entram os desta loja, sem conta e com o mesmo telefone; o resto é ignorado. Erros: 409 `ligada` (o aparelho já tem conta nesta loja); 400 `telefone` ou `dados`; 429 `muitos` (10 por endereço por hora, separado do limite de pedidos).
- `GET /conta` → Conta. Sem cookie, ou cookie que não vale: 401 `conta`. Só manda apagar o cookie se o pedido trouxe o desta loja (vale para todo 401 `conta`).
- `PUT /conta` `{ nome?, entrega?, gostos?, favoritos?, favoritar?, desfavoritar? }` → Conta. Só muda o que vier. O telefone não muda. `entrega`: "", retirar ou entregar. `gostos`: até 12 textos de 80 letras. `favoritos`, `favoritar`, `desfavoritar`: até 100 cada, `p:id` ou `k:id` (id até 60); repetidos saem. 401 `conta`.
  - `favoritar` e `desfavoritar` mexem na lista que está no banco, então dois aparelhos não se apagam: primeiro tira, depois põe no fim; passando de 100, os novos ficam de fora. `favoritos` troca a lista inteira. 409 `ocupado` se a lista mudou 5 vezes seguidas durante a gravação (tentar de novo).
- `DELETE /conta` → `{ ok }`. Os pedidos ficam, sem conta. Conta confirmada: apaga todas as contas, aparelhos e links daquele número na loja. Não confirmada: apaga só ela. 401 `conta`.
- `POST /conta/sair` `{}` → `{ ok }`, sempre. Desliga só este aparelho.
- `POST /entrar/ver` `{ codigo }` → `{ nome, telefone:"(11) 9••••-0001" }`, sem gastar. 404 `acesso` (não existe, venceu, já usado ou de outra loja); 429 `muitos` (30 por endereço por hora).
- `POST /entrar` `{ codigo, tentativa? }` → Conta e o cookie. Gasta o código (dois ao mesmo tempo: um entra). `tentativa`: 32 hex sorteados pela página; o mesmo código com a mesma tentativa vale de novo por 10 minutos depois do primeiro uso (resposta perdida) e dá cookie novo. Sem tentativa, ou com outra: 404. `/entrar/ver` de código usado: 404. Outro link para o número, ou apagar a conta confirmada, encerra a repetição. Acha ou cria a conta confirmada e liga a ela os pedidos sem conta daquele número. Aparelho com conta não confirmada do mesmo número: junta pedidos, gostos e favoritos e apaga a antiga. Outra conta: o aparelho só troca. Mesmos erros do `/entrar/ver` (limite próprio).
- `POST /pedidos` com o cookie: o pedido nasce na conta. Cookie que não vale não impede o pedido.

Conta = `{ nome, telefone, confirmada, entrega, gostos:[tipo], favoritos:["p:id"], pedidos:[{ id, numero, criado, estado, total, pago, itens:[{ t, id, nome, tipo, desenho, qtd, aprovada, preco }] }] }`. Pedidos do mais novo ao mais antigo, até 100. `pago`: há pagamento `pago` que cobre a cobrança, ou `pagoDireto` maior que 0; não consulta o Mercado Pago.

## Prazos de guarda
A limpeza roda uma vez por dia: cada prazo pode passar até um dia. "Parado" conta da última mudança do pedido feita pela vendedora (ou da criação); reenviar o mesmo estado não renova.

| O que | Quando é apagado |
| --- | --- |
| Pedido sem conta, e de número sem conta confirmada na loja | 30 dias depois de fechado (entregue, recusado, cancelado); qualquer outro, 90 dias parado |
| Pedido em alguma conta (confirmada ou não), ou de número com conta confirmada na loja | 365 dias parado, mesmo com a conta em uso |
| Conta (nome, WhatsApp, gostos, favoritos, como receber) | 365 dias sem uso (abrir, mudar, pedir ou entrar), ou na hora quando a cliente apaga |
| Aparelho ligado | ao sair, ao apagar, com a conta, quando passa de 10, ou 400 dias sem abrir a conta |
| Link de entrada (nome e telefone) | não usado: depois de 7 dias; usado: na hora, ou, se veio com `tentativa`, na primeira limpeza 10 minutos depois |
| Contador por endereço de internet (só um resumo) | depois de um ou dois dias |
| Cobrança (sem dado pessoal) | 400 dias depois de criada. Pagamento recebido nunca é apagado (sem dado pessoal) |

- **Exceção:** pedido com cobrança do Mercado Pago ainda não encerrada fica até 90 dias depois de ela vencer, mesmo que o prazo acima já tenha passado.
- Apagar a conta não apaga os pedidos: eles ficam sem conta e passam ao prazo da primeira linha, contado da última mudança (o já vencido sai na limpeza seguinte; o resto, em até 90 dias). Se a conta apagada não era confirmada e o número tem conta confirmada, o pedido continua nos 365 dias. Quando a conta sai por falta de uso, vale o mesmo.
- Estes prazos são do banco em uso. A recuperação automática da própria Cloudflare (D1 Time Travel) e o que já foi para o app da vendedora ficam fora deles.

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
- `POST /v1/minha/acessos` `{ telefone, nome }` → 201 `{ url }`: `https://servidor/<slug>#entrar/<64 hex>`, para mandar no WhatsApp desse número. Vale 7 dias e uma vez; outro para o mesmo número cancela o anterior. 400 `telefone` ou `dados`.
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
