# Meu Estoque

App Android para controlar o estoque de joias, perfumes e cremes. Tudo fica guardado no celular: sem conta, sem servidor e sem mensalidade.

## O que faz
- Escaneia o código de barras (funciona sem internet) para cadastrar, vender, tirar ou dar entrada.
- Novo na 1.2: escanear dentro do cadastro (com aviso se o código já for de outro produto), buscar pelo código na tela Produtos e tirar a foto pela câmera ou escolher da galeria.
- Entende frases faladas ou escritas, como "2 cremes para mãos da Avon para a Maria". Na dúvida, pergunta. Nada é salvo sem conferir.
- Novo na 1.3: kits montados com vários produtos, com preço próprio; na venda o estoque de cada produto baixa junto.
- Clientes e o que cada um comprou.
- Tela **Vendas**: quanto vendeu e o lucro por mês, ano ou desde o começo, gráfico mês a mês, produtos mais vendidos (por quantidade ou por lucro), quem mais comprou e produtos parados há mais de 2 meses.
- Validade por lote (sai primeiro o que vence antes), aviso de estoque baixo e de vencimento.
- Histórico com desfazer, fotos e backup em arquivo.

## Como o lucro é calculado
**Lucro = vendido − custo dos produtos vendidos − perdas e quebras.**
- O custo de cada peça é o que estava gravado na venda; se não havia, o custo atual do produto. Sem nenhum dos dois, a tela avisa que o lucro real é menor (custo zero conta como zero).
- Devolução de cliente tira o valor, o custo e a quantidade no mês em que aconteceu.
- Uso próprio aparece à parte e não entra na conta. Movimentações desfeitas são ignoradas.
- A comparação de um mês ou ano ainda em andamento usa o mesmo trecho do período anterior (até o mesmo dia).

A fonte é a Atkinson Hyperlegible Next (licença OFL, em `www/fontes/`).

O mesmo código pode estar em mais de um produto (etiqueta de joia): nesse caso o app pergunta qual é.

## Como está organizado
- `www/js/nucleo.js`: regras do estoque. `www/js/ditado.js`: entende as frases, sem IA externa.
- `www/js/banco.js`: dados no celular (IndexedDB). `www/js/app.js`: telas. `www/js/nativo.js`: ponte com o Android.
- `android/app/src/main/java/`: leitor (CameraX + ML Kit), voz (`SpeechRecognizer`) e envio do backup.

## Testar
```
npm install
npm test              # regras e frases
npm run test:telas    # telas de ponta a ponta (precisa do Playwright)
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

## Fonte
`www/fontes/atkinson.woff2` é a Atkinson Hyperlegible Next (licença OFL, na mesma pasta), adaptada: o zero perdeu o corte no meio, para os preços ficarem mais limpos.
