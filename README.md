# Meu Estoque

App Android para controlar o estoque de joias, perfumes e cremes. Tudo fica guardado no celular e funciona sem internet. A loja online é opcional.

## O que faz
- Escaneia o código de barras (funciona sem internet) para cadastrar, vender, tirar ou dar entrada.
- Novo na 1.2: escanear dentro do cadastro (com aviso se o código já for de outro produto), buscar pelo código na tela Produtos e tirar a foto pela câmera ou escolher da galeria.
- Entende frases faladas ou escritas, como "2 cremes para mãos da Avon para a Maria". Na dúvida, pergunta. Nada é salvo sem conferir.
- Novo na 1.3: kits montados com vários produtos, com preço próprio; na venda o estoque de cada produto baixa junto.
- Clientes e o que cada um comprou.
- Novo na 1.4: visual Vitrine e **Pedidos**. A peça fica guardada para a pessoa (7 dias, só avisa) e só vira venda na entrega. O app mostra quanto está livre e avisa antes de vender uma peça guardada.
- Novo na 1.5: **loja online**. As clientes escolhem pelo link, ela aprova tudo, uma parte ou recusa, e só então a cliente pode pagar por Pix ou cartão. Sem a loja ligada, o app não usa a internet.
- Novo na 1.6: **lista de compras** que calcula quanto comprar pelo ritmo de vendas e vai pronta para o WhatsApp; foto grande sem mostrar custo e imagem com nome e preço para mandar à cliente; "Cadastrar parecido" para outra cor ou tamanho; escanear a caixa inteira e cadastrar as novidades depois; tipos e marcas sem repetição ("creme" vira "Cremes"); "Tirar sem vender" pede o motivo; "Não vou repor" deixa peça única fora da lista; botão de WhatsApp na ficha da cliente.
- Novo na 1.7: **cores e tamanhos** do mesmo modelo, cada um com o seu estoque, num cartão só na loja; resposta completa do pedido pronta para o WhatsApp; dia combinado da entrega e aviso de reserva fora do prazo; "Pediram e não tinha" na lista de compras; "Quem chamar para repor" creme e perfume; clientes por tempo sem comprar; detalhes da peça e textos de retirada e entrega na loja; a foto para a cliente leva o link da peça.
- Novo na 1.8: **tipos de produto** criados por ela, no meio do cadastro ou em Produtos › Tipos de produto, onde também muda o nome e apaga; vão no backup. O teclado não cobre mais o campo.
- Novo na 1.10: dinheiro digitado **como no banco**, sem vírgula (2590 vira 25,90); validade no formato **01/28**; **marcas e linhas** cadastradas, escolhidas numa lista com busca que diminui enquanto se digita. Para arrumar as listas: Produtos › Marcas e linhas.
- Novo na 1.12: a aba Produtos mostra o **total de custo, o total líquido (tudo pelo preço de venda) e o lucro** se vender tudo o que está no estoque.
- Novo na 1.13: **backup online**. Ligado com um código, o app envia sozinho o que mudou, aguenta ficar sem internet e recupera tudo num celular novo ou volta a um dos últimos 30 dias. O servidor (`servidor-backup/`) ainda não está publicado.
- Novo na 1.19: o cadastro pergunta antes de **sair sem salvar**; numa venda pela metade, o botão grande é "Continuar"; a barra de Vender mostra **para quem é a venda**; joia com 1 unidade não nasce "Acabando"; os totais dizem "Custou", "Se vender tudo, entra" e "Lucro"; em Avisos, a peça vencida mostra "Tirar". Pedidos e loja: a tela conta que o dia combinado vai na mensagem, o pedido separado em parte avisa logo no começo, Minha loja avisa antes de mandar o link com a loja fechada ou vazia, e as peças com foto aparecem primeiro.
- Novo na 1.18: com o app vazio, **"Já usava o app? Recuperar meus dados"**; o aviso de backup não fica mais escondido atrás de outro; "Cadastrar outro" logo depois de salvar; e "Mandar resumo no WhatsApp" na venda concluída. Para a loja: total antes de enviar, pedido pronto pelo WhatsApp se ela falhar duas vezes, contagem de peças sem foto antes de abrir e selo "Falta avisar" nos reservados.
- Novo na 1.17: **telefone arrumado sozinho** e avisos embaixo do campo, na hora; cadastro com "Mais opções"; o backup em arquivo só conta depois de "Sim, mandei"; "separa um creme para a Maria" abre Guardar pedido em vez de venda; e a mensagem do pedido diz o dia combinado. Depois de atualizar, o app mostra uma vez **o que mudou** (`www/js/novidades.js`; também em Backup e ajuda). Na loja: esboço da página enquanto carrega, resposta ao toque e iPhone antigo.
- Novo na 1.16: **cada compra guarda o próprio custo**. Sai primeiro o que vence antes e, no mesmo vencimento, a compra mais antiga; a ficha mostra quanto custou cada uma (e deixa corrigir), e quando o custo muda o app pergunta se o preço de venda muda junto. Vendas antigas não mudam.
- Novo na 1.15: **conta da cliente** na loja online, opcional e sem senha: pedidos em andamento e anteriores, favoritos, "Para você" e "Comprar de novo". Para entrar em outro celular, o botão "Mandar acesso da loja" prepara um link de uso único no WhatsApp da cliente.
- Novo na 1.14: com a loja aberta, o celular **avisa de pedido novo com o app fechado** (consulta a loja a cada 15 minutos ou mais, sem Firebase); **Pix direto** na chave dela, com QR e valor certo para a cliente, e o botão "Recebi o Pix"; **código novo da loja** sem mudar o link, para celular trocado ou chave vazada.
- Novo na 1.11: **venda para pagar depois**. Ao concluir, o app pergunta se já foi pago; a ficha mostra o que falta, registra pagamentos em partes, cobra no WhatsApp e o celular lembra no dia combinado.
- Novo na 1.9: **tutorial guiado**. Na primeira vez em cada tela, o app destaca um botão por vez e explica; dá para pular, rever pelo botão **?** ou recomeçar em Backup e ajuda. Só explica: não mexe nos dados. Textos em `www/js/roteiro.js`.
- Tela **Resultado**: quanto vendeu e o lucro por mês, ano ou desde o começo, gráfico mês a mês, produtos mais vendidos (por quantidade ou por lucro), quem mais comprou e produtos parados há mais de 2 meses.
- Validade por lote (sai primeiro o que vence antes), aviso de estoque baixo e de vencimento.
- Histórico com desfazer, fotos e backup em arquivo.

## Como o lucro é calculado
**Lucro = vendido − custo dos produtos vendidos − perdas e quebras.**
- Cada compra guarda o próprio custo. A venda soma o custo exato das peças que saíram (primeiro as que vencem antes; no mesmo vencimento, as que entraram antes) e grava isso nela, então compra nova não muda o resultado do que já foi vendido.
- O estoque de antes da 1.16 fica com o custo que o produto tinha até a primeira compra a outro preço.
- Se a venda não tinha custo gravado, vale o custo atual do produto (o da última compra). Sem nenhum dos dois, a tela avisa que o lucro real é menor (custo zero conta como zero).
- Devolução de cliente tira o valor, o custo (o da venda mais recente daquela cliente, se o app achar) e a quantidade no mês em que aconteceu.
- Uso próprio aparece à parte e não entra na conta. Movimentações desfeitas são ignoradas.
- A comparação de um mês ou ano ainda em andamento usa o mesmo trecho do período anterior (até o mesmo dia).

O mesmo código pode estar em mais de um produto (etiqueta de joia): nesse caso o app pergunta qual é.

## Como a lista de compras calcula
- Olha as vendas dos últimos 90 dias e divide pelos dias em que havia estoque (no mínimo 30), para um período sem o produto não parecer falta de procura.
- Multiplica pelo tempo que ela quer que dure (15 dias, 1 ou 2 meses), soma uma folga e desconta o que já tem livre. Peças de pedidos entram na conta; peças vencidas não.
- Com menos de 2 vendas ou 3 unidades não há estatística: sugere só passar do aviso de estoque baixo, e a tela diz isso.

## Como está organizado
- `www/js/nucleo.js`: regras do estoque. `www/js/ditado.js`: entende as frases, sem IA externa.
- `www/js/pedidos.js`: regras dos pedidos. A reserva é sempre a soma dos pedidos aprovados, nunca gravada no produto. `www/js/telas-pedidos.js`: as telas.
- `www/js/loja.js`: regras da loja online. `www/js/sincronia.js`: conversa com o servidor. `www/js/telas-loja.js`: tela Minha loja e avisos de pagamento.
- `www/js/reposicao.js`: conta da lista de compras. `www/js/telas-compras.js`: a tela. `www/js/telas-foto.js`: foto grande e imagem para a cliente. `www/js/tipos.js`: tipos e marcas equivalentes. `www/js/modelos.js`: cores e tamanhos.
- `www/js/mensagens.js`: textos do WhatsApp nos pedidos. `www/js/clientes.js` e `www/js/telas-clientes.js`: quem chamar para repor.
- `www/js/contas.js`: regras da conta de cada cliente (venda para pagar depois). `www/js/telas-contas.js`: as perguntas, a ficha, "A receber" e os lembretes.
- `servidor/`: a loja (Cloudflare Worker e D1) e a página da cliente. Como pôr no ar: [servidor/LEIA-ME.md](servidor/LEIA-ME.md).
- `www/js/banco.js`: dados no celular (IndexedDB). `www/js/app.js`: telas. `www/js/nativo.js`: ponte com o Android. `www/js/telas-tipos.js`: tipos de produto. `www/js/teclado.js`: mantém o campo à vista com o teclado aberto.
- `android/app/src/main/java/`: leitor (CameraX + ML Kit), voz (`SpeechRecognizer`) e envio do backup.

## Testar
```
npm install
npm test              # regras e frases
npm run test:telas    # telas de ponta a ponta (precisa do Playwright); uma parte só: npm run test:telas -- pedidos
node testes/loja-telas.cjs   # página da cliente (também precisa do Playwright)
```

## Gerar o APK
Precisa de Node, JDK 17 ou 21 e Android SDK 35.
```
npx cap sync android
cd android && ./gradlew assembleRelease
```
O arquivo sai em `android/app/build/outputs/apk/release/`. A cada versão nova, aumente `versionCode` em `android/app/build.gradle`.

**Chave de assinatura:** fica em `assinatura/` (`meu-estoque.keystore` e `senha.txt`), fora do Git. Guarde uma cópia segura. Sem ela não dá para atualizar o app por cima, e desinstalar apaga os dados.

## Falta testar em um celular de verdade

- Leitura das etiquetas reais, principalmente as pequenas de joia.
- Voz com e sem internet. Sem internet, o português precisa estar baixado no Android; no Android 12 ou mais novo o app tenta primeiro a voz do próprio aparelho.
- Enviar o backup ao Google Drive ou WhatsApp e recuperar.
- Foto pela câmera e campo de validade.
- "Mandar para cliente": se o WhatsApp mostra o texto com o link junto da foto.
- Botão de WhatsApp nos pedidos e lista de compras no WhatsApp.
- Loja online: ligar com o código, mandar o link, receber pedido. Pagamento com o Mercado Pago de verdade.

## Fonte
`www/fontes/` traz a Schibsted Grotesk (licença OFL, na mesma pasta).
