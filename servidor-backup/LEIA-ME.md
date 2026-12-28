# Pôr o backup online no ar

Roda na Cloudflare (Worker + banco D1), separado da loja online. A especificação está em [CONTRATO.md](CONTRATO.md).
Ainda não foi publicado. O app já sabe enviar (1.13): falta só colar o código em Resultado › Backup › Backup online.

Rode um comando por vez, dentro da pasta `servidor-backup/`.

1. Crie uma conta em https://dash.cloudflare.com e rode `npx wrangler login`.
2. `npx wrangler d1 create meu-estoque-backup`. Copie o `database_id` que aparecer para a linha `d1_databases` de `wrangler.jsonc`.
3. `npx wrangler d1 execute meu-estoque-backup --remote --file esquema.sql`
4. `npx wrangler deploy`. No fim aparece o endereço, que começa com `https://`.
5. `node criar-backup.mjs https://ENDERECO joana "Joana"`, trocando pelo endereço, o apelido e o nome.
6. `npx wrangler d1 execute meu-estoque-backup --remote --file criar-backup.sql`
7. `codigo-do-backup.txt` é o código para colar no app. Ele dá acesso a tudo: clientes, telefones, vendas e quem deve. Guarde num lugar seguro, fora do celular dela: sem ele não dá para recuperar num celular novo. Depois apague os dois arquivos daqui.

## Se perder o código, ou se ele vazar
`node criar-backup.mjs https://ENDERECO --nova-chave ID` (o ID é a parte antes do ponto, como `joana-a1b2c3`) e repita o passo 6. O código antigo para de valer e os dados ficam.

## Experimentar neste computador, sem conta
1. `npx wrangler d1 execute meu-estoque-backup --local --file esquema.sql`
2. `npx wrangler dev`

## Limites do plano gratuito
O banco vai até 500 MB. As fotos são quase tudo: a 150 kB cada, cabem umas 3 mil. O resto (vendas, clientes, produtos) ocupa pouco.
