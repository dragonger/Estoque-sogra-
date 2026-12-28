# Backup online: contrato entre o servidor e o app

O celular é a fonte da verdade. Tudo é gravado primeiro nele, com ou sem internet; quando ela volta, ele envia o que ficou pendente. O servidor só guarda. Ele nunca muda nada no celular sozinho.

Datas em ISO 8601. Erros: status HTTP e `{ "erro": "codigo" }`. Todas as rotas usam `Authorization: Bearer id.chave` (erro 401 `chave`).
Código de ligação, colado uma vez no app: `https://servidor/#id.chave`

## O que é guardado
Registros `{ tipo, id, dados }`, com `dados` igual ao que o app tem no IndexedDB:
- `produtos`, `clientes` (com a conta do fiado), `operacoes`, `kits`, `pedidos`: `dados.id` é o próprio `id`
- `config`: só `tipos`, `marcas` e `tiposSeparados`. O servidor recusa o resto, para a chave da loja online nunca vir para cá.
- `fotos`: `id` do produto e `dados: { hash }`. A imagem vai à parte.

`dados: null` quer dizer apagado.

## Rotas
- `GET /v1/backup` → `{ nome, aparelho, aparelhoNome, numero, resumo, seq, pontos:[{ seq, quando }], parcial, faltam:[hash] }`
  - `aparelho`: o celular que pode enviar, ou null. `numero`: o último envio aceito. `resumo`: o SHA-256 do corpo dele, ou null se o celular acabou de assumir. `seq`: o estado atual do servidor.
  - `pontos`: de onde dá para recuperar, o mais novo primeiro. Um por dia, o último envio completo do dia, por 30 dias. O último completo nunca some, mesmo se o celular parar de enviar. Entra também o que valia antes de cada envio com `guardar`.
  - `parcial`: `{ seq, quando }` do último envio quando nenhum foi completo. Dá para baixar esse `seq` só enquanto não houver um completo.
- `PUT /v1/backup/aparelho` `{ aparelho, nome, de, seq }` → `{ ok, numero }`
  - `aparelho`: 32 hex, sorteados de novo a cada vez que um celular assume. `de`: o que estava ligado antes, ou null. `seq`: o que veio no `GET` antes de baixar.
  - 409 `aparelho` com `{ aparelho, aparelhoNome }` se o atual não é `de`. 409 `mudou` com `{ seq }` se o outro celular enviou algo depois: baixar de novo.
- `PUT /v1/backup/envio` `{ aparelho, numero, completo, guardar?, mudancas:[{ tipo, id, dados }] }` → `{ ok, faltam:[hash] }`
  - até 100 mudanças e 150 kB por envio; um registro maior, até 400 kB, vai sozinho. Cada registro uma vez só.
  - entra inteiro ou não entra. `completo: false` se ainda há partes por vir: só um envio completo vira ponto de recuperação. `guardar: true`: vem aí uma troca grande, o último ponto completo não pode ser escondido pelo próximo do mesmo dia.
  - 409 `numero` com `{ numero }`: número já usado ou atrasado. 409 `aparelho`: outro celular assumiu.
  - 400 `dados` ou `grande` com `{ tipo, id }` do registro recusado; 413 `grande`: o envio inteiro passou do limite.
- `PUT /v1/backup/imagens/:hash` corpo = bytes (até 900 kB, JPEG, PNG ou WebP; o hash é o SHA-256 dos bytes). `GET` devolve a imagem.
- `GET /v1/backup/pontos/:seq?depois=` → `{ registros:[{ tipo, id, dados }], depois }`. Repetir com o `depois` recebido até ele vir null.
- `GET /v1/backup/resumos?depois=` → `{ registros:[{ tipo, id, hash }], depois }`. `hash`: SHA-256 de `JSON.stringify(dados)`.

## O que o app faz (`www/js/copia.js`, fila em `www/js/banco.js`)

### Todo dia
1. **Gravar primeiro no celular.** Na mesma transação, marcar o registro como pendente. Assim nada se perde se o app fechar.
2. **Enviar ao voltar a internet**, ao abrir o app e pouco depois de cada mudança, um envio por vez. Vai o valor atual de cada pendente, não a lista de tudo o que aconteceu.
3. **Só tirar dos pendentes depois do `ok`**, e só se o registro não mudou enquanto enviava.
4. **`numero` sempre sobe**, a partir do que o servidor informou. Repetir o mesmo número só com o corpo idêntico, byte a byte. Se o conteúdo mudou, usar o próximo. Antes de sair, o celular grava o número e o SHA-256 do corpo.
   **Antes do primeiro envio de cada ciclo, e ao abrir o app, conferir com `GET /v1/backup`** se o `resumo` é de um envio que este celular fez. Se não é, ou se vier 409 `numero`, este celular é uma cópia mais velha (o Android restaurou o app em outro aparelho): parar e perguntar o que vale. Comparar só os números não basta, porque tentativas sem rede também os fazem subir.
5. **`completo: true` só no envio que esvazia os pendentes**, contando o que mudou durante as partes anteriores. Em qualquer outro, `false`: um ponto não pode ter a venda sem a baixa no estoque. Se a fila esvaziou e o último envio foi parcial, mandar um envio vazio com `true` para fechar o dia.
6. **Enviar as imagens de `faltam`** depois de cada envio, até vir vazia. Se o celular não tem mais uma delas, enviar aquele registro de `fotos` com `dados: null`. Parar se uma rodada não avançar. Só mostrar "backup em dia" sem pendentes e com `faltam` vazia.

### Quando algo dá errado
7. **Sem internet, 5xx ou 401:** manter os pendentes e tentar depois. No 401, avisar que o código não vale mais.
8. **400 com `{ tipo, id }`:** separar esse registro, avisar, e enviar o resto com `completo: false`. Um registro ruim não pode segurar os outros. **413:** dividir.
9. **409 `aparelho`:** parar de enviar e avisar que outro celular está sendo usado. O app continua funcionando sozinho.

### Ligar pela primeira vez
10. Se o servidor está vazio: assumir e marcar **tudo** como pendente, inclusive fotos e configurações. Não só o que mudar dali em diante.
11. Se o servidor já tem dados e o celular está vazio (app reinstalado, celular novo): **nunca enviar a diferença**, porque ela apagaria o backup. Oferecer recuperar.
12. Se os dois têm dados: perguntar qual vale. Antes de qualquer envio que apague muitos registros, confirmar mostrando a quantidade.

### Recuperar num celular novo
13. Pedir para abrir o celular antigo com internet antes, se ele ainda funciona: venda que ele não enviou não está no servidor.
14. `GET /v1/backup`, guardar o `seq`, escolher o ponto, baixar todos os registros e as imagens de `fotos`. Imagem com 404 fica sem foto, sem parar a recuperação. Nada muda no celular ainda.
15. Avisar qual celular vai parar de enviar e assumir, com o `seq` guardado. No 409 `mudou`, voltar ao passo 14. Só depois do `ok`, gravar tudo numa transação só.
16. Logo depois de assumir, mandar um envio vazio com `guardar: true` (deixa para trás o que ainda estiver preso na rede e mantém na lista o que valia antes), comparar com `resumos` e enviar toda a diferença, com `dados: null` para o que não existe no celular. Sem isso, o próximo ponto misturaria o que ela escolheu com o que estava lá. Vale também depois de recuperar um backup em arquivo.

## Dois celulares ao mesmo tempo
Não. Um celular envia por vez. Usar dois juntos exigiria somar as vendas dos dois, e não só guardar cópia.
