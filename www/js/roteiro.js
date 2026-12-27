// O que o tutorial explica em cada tela. Regras em tutorial.js.
// [id, alvo, titulo, texto, extra]. Alvo: um seletor (vale o primeiro a vista) ou varios (destaca todos juntos).
// Passo cujo alvo nao esta na tela fica para quando aparecer. Id novo = explicacao que ela ainda nao viu.
// extra.fora: nao mostra enquanto isto estiver na tela. extra.ir: o ultimo botao leva a outra tela.
export const MAXIMO = 7;

const cadastro = [
  ['foto', '.foto', 'Foto da peça', 'Tire na hora ou escolha uma da Galeria. Pode deixar sem foto e pôr depois.'],
  ['codigo', '.com-bt', 'Código de barras', 'Toque em Escanear e aponte para o código. Se a peça não tem código, deixe vazio.'],
  ['numeros', ['[name=preco]', '[name=custo]', '[name=validade]'], 'Preço e validade', 'Digite só os números: 2590 vira 25,90 e a validade 0128 vira 01/28. Custo é quanto você pagou.'],
  ['marca', ['#marcaB', '#linhaB'], 'Marca e linha', 'Toque e escreva um pedaço do nome: a lista vai diminuindo. Se não achar, cadastre ali mesmo.'],
  ['tipo', ['#tiposF', '.abre'], 'Tipo e detalhes', 'Toque no tipo certo ou crie um novo. Em Detalhes para a cliente, escreva coisas como aro 16 ou 100 ml.'],
  ['avisar', ['[name=minimo]', '.marcar'], 'Avisar quando acabar', 'Com 2, o app avisa quando sobrarem 2. Se a peça é única, marque Não vou repor.'],
  ['apelido', '[name=apelidos]', 'Apelido para falar', 'Escreva como você chama este produto no dia a dia. Assim o app reconhece quando você falar.'],
];

export const ROTEIRO = {
  inicio: [
    ['abas', '#abas', 'As partes do app', 'Aqui embaixo você troca de parte: Vender, Pedidos, Produtos, Clientes e Resultado. Cada uma explica o que faz quando você abrir.'],
    ['busca', '.busca', 'Buscar', 'Escreva um pedaço do nome. A lista muda enquanto você escreve.'],
    ['falar', '[data-ir=ditar]', 'Falar', 'Diga “vendi 2 batons para a Joana” e o app monta a venda. Você confere antes de salvar.'],
    ['escanear', '[data-a=escanearVenda]', 'Escanear', 'Aponte a câmera para o código de barras e o produto vai para a sacola. Se ele ainda não está cadastrado, dá para cadastrar na hora.'],
    ['tipos', '.tipos', 'Ver só um tipo', 'Toque em um tipo para ver só ele. Toque em Tudo para voltar. Quando você tiver kits, eles também aparecem aqui.'],
    ['produto', '.item[data-a=por]', 'Pôr na sacola', 'Cada toque no produto põe um na sacola. Depois, use − e + em cima dele para acertar a quantidade.'],
    ['avisos', '#tela .aviso', 'Avisos', 'O que precisa de você aparece nesta faixa amarela, como produto acabando, reserva fora do prazo ou backup. Toque para ver.', { fora: '.sacola-bar' }],
    ['sacola', '.sacola-bar', 'A sua sacola', 'Aqui aparecem quantos itens e o total. Toque para conferir e concluir a venda.'],
    ['primeiro', '#res [data-ir=novo]', 'Comece por aqui', 'Cadastre o primeiro produto. Depois dele, você já pode vender.', { ir: 'novo', botao: 'Cadastrar produto' }],
  ],
  ditar: [
    ['mic', '#mic', 'Falar', 'Toque, diga o que aconteceu e toque de novo quando terminar.'],
    ['frase', '#frase', 'Escrever', 'O que você falou aparece aqui, e dá para corrigir. Se preferir, escreva em vez de falar.'],
    ['exemplos', ['#tela h2', '#tela h2 ~ p:nth-of-type(4)'], 'Jeitos de dizer', 'Serve para venda, para o que chegou e para o que quebrou. Fale a quantidade, o produto e para quem foi.'],
    ['continuar', '[data-a=entender]', 'Conferir', 'Continuar mostra o que o app entendeu. Nada é salvo antes de você confirmar.'],
  ],
  sacola: [
    ['itens', '.it', 'Quantidade e preço', 'Use − e + para mudar a quantidade. Toque no preço para mudar só nesta venda, se deu desconto.'],
    ['quem', '.quem', 'Para quem é', 'Toque no nome da cliente. Em Outra, você procura ou cria uma nova. Também pode deixar sem cliente.'],
    ['mais', ['#tela [data-a=itemScan]', '#tela [data-a=itemNome]'], 'Pôr mais produtos', 'Escaneie ou procure pelo nome, sem sair da sacola.'],
    ['kit', '[data-a=guardarKit]', 'Guardar como kit', 'Vende sempre esses produtos juntos? Guarde como kit e, na próxima vez, é um toque só.'],
    ['naovenda', '#tela [data-a=tipo][data-t=""]', 'Se não foi venda', 'Usou, quebrou ou devolveu ao fornecedor? Toque aqui para sair do estoque sem contar como venda.'],
    ['guardar', '[data-a=guardarPedido]', 'Guardar para depois', 'Se a cliente vai pegar outro dia, a peça fica reservada para ela e só vira venda na entrega.'],
    ['concluir', '[data-a=confirmar]', 'Concluir venda', 'Salva a venda e tira as peças do estoque. Se desistir, toque em Descartar, lá em cima.'],
  ],
  feito: [
    ['valor', '.papel .valor', 'Tudo salvo', 'As peças já saíram do estoque e o valor já está em Resultado.'],
    ['desfazer', '[data-a=desfazerVenda]', 'Errou alguma coisa?', 'Desfazer põe as peças de volta no estoque. O app pergunta antes.'],
  ],
  pedidos: [
    ['abas', '#tela .seg', 'Novos, Reservados e Entregues', 'Novos são os que você ainda não respondeu. Reservados estão separados para a cliente. Entregues já viraram venda.'],
    ['pedido', '.cart', 'Abrir o pedido', 'Toque para ver os itens, responder à cliente ou confirmar a entrega.'],
    ['loja', '.lojinha', 'A sua loja', 'Mostra se a loja está aberta. Toque para mandar o link às clientes, abrir ou fechar.'],
    ['anotar', '[data-a=anotarPedido]', 'Anotar pedido', 'A cliente quer uma peça para depois? Escolha os produtos, abra a sacola e toque em Guardar para depois.'],
  ],
  guardar: [
    ['quem', '.quem', 'Para quem é', 'Escolha a cliente ou toque em Outra. Aqui o nome é obrigatório.'],
    ['telefone', '#telPedido', 'Telefone', 'Com o telefone, o pedido ganha o botão do WhatsApp. Pode deixar vazio.'],
    ['recebe', ['[data-a=comoRecebe][data-c=retirar]', '[data-a=comoRecebe][data-c=entregar]'], 'Como vai receber', 'Marque se ela vem buscar ou se você entrega.'],
    ['obs', '#obsPedido', 'Observação', 'Escreva o que não pode esquecer, como “embrulhar para presente”.'],
    ['reservar', '#base', 'Reservar ou só anotar', 'Reservar separa as peças por 7 dias. Só anotar guarda o pedido, mas as peças continuam livres para vender.'],
  ],
  pedido: [
    ['itens', '#tela .it', 'O que ela pediu', 'Aqui estão os itens do pedido. Se faltar peça, o app avisa em vermelho.'],
    ['zap', '#tela a[href*="wa.me"]', 'WhatsApp', 'Abre a conversa com a mensagem já escrita. Você lê e envia.'],
    ['reservar', '[data-a=aprovarPedido]', 'Reservar tudo', 'Separa as peças para ela. O estoque só baixa quando você confirmar a entrega.'],
    ['parte', '#base [data-ir^="escolher/"]', 'Reservar só uma parte', 'Se não tem tudo, escolha aqui o que vai separar.'],
    ['recusar', '[data-a=recusarPedido]', 'Recusar', 'Use quando não der para atender. O motivo fica anotado só para você.'],
    ['dia', ['[data-a=marcarDia]', '[data-a=outroDia]'], 'Dia combinado', 'Marque o dia da entrega para não esquecer. Só você vê.'],
    ['prazo', '[data-a=renovarPedido]', 'Guardar por mais tempo', 'O prazo passou ou vai passar antes do dia combinado. Toque para aumentar.'],
    ['entregar', '[data-a=entregarPedido]', 'Confirmar entrega', 'Toque só quando entregar e receber. Aí vira venda e as peças saem do estoque.'],
    ['cancelar', '[data-a=cancelarPedido]', 'Cancelar reserva', 'Se ela desistir, as peças ficam livres para vender de novo.'],
    ['desfazer', '[data-a=desfazerEntrega]', 'Desfazer entrega', 'Confirmou por engano? As peças voltam ao estoque e continuam reservadas para ela.'],
  ],
  escolher: [
    ['marcar', '.marcar', 'Marque o que vai guardar', 'Deixe marcado só o que você vai separar. O que ficar de fora continua livre para vender.'],
    ['reservar', '[data-a=reservarEscolha]', 'Reservar', 'Mostra quantos itens estão marcados e separa para a cliente.'],
  ],
  loja: [
    ['abrir', '.chave.grande', 'Abrir e fechar', 'Aberta, as clientes podem pedir. Fechada, ninguém consegue pedir.'],
    ['link', ['.link', '.link + .bts'], 'Link para mandar', 'É o endereço da sua loja. Copie ou mande direto no WhatsApp.'],
    ['ver', '#tela a.cheio', 'Ver como a cliente vê', 'Abre a loja igual aparece no celular dela.'],
    ['dados', ['#nomeLoja', '#zapLoja'], 'Nome e WhatsApp', 'É o que a cliente vê para saber de quem é a loja e falar com você.'],
    ['receber', ['#sobreRetirada', '#sobreEntrega'], 'Retirada e entrega', 'Explique como funciona. Por segurança, não escreva o endereço da sua casa.'],
    ['pagar', '.chave:has(#pagarOnline)', 'Pix e cartão', 'Ligado, a cliente paga pela loja, mas só depois que você aprovar o pedido.'],
    ['mostrar', '.chave:has([data-ver])', 'O que aparece', 'Desligue a chave para esconder um produto. O que acaba some sozinho.'],
  ],
  produtos: [
    ['novo', ['#base [data-ir=novo]', '#base [data-ir="kitEditar/novo"]'], 'Cadastrar produto ou kit', 'Produto é uma peça só. Kit junta várias peças com um preço, como um kit de presente.'],
    ['entrada', '#base [data-a=novaEntrada]', 'Dar entrada', 'Chegou mercadoria? Toque aqui para somar ao estoque.'],
    ['busca', ['.busca', '[data-a=buscarCodigo]'], 'Achar um produto', 'Escreva um pedaço do nome ou escaneie o código para abrir a ficha dele.'],
    ['compras', '[data-ir=compras]', 'Lista de compras', 'O app calcula o que está acabando e quanto comprar.'],
    ['tipos', ['#tela [data-ir=tipos]', '#tela [data-ir=marcas]'], 'Tipos, marcas e linhas', 'Crie as suas, mude o nome ou apague.'],
    ['tirar', '#tela [data-a=tirarSemVender]', 'Tirar sem vender', 'Para o que você usou, quebrou ou devolveu ao fornecedor.'],
    ['ficha', '#res .rg', 'Abrir a ficha', 'Toque no produto para ver preço, estoque e validade, ou para mudar alguma coisa.'],
  ],
  novo: cadastro,
  parecido: [
    ['escolha', '#tela .seg', 'O que é parecido?', 'Outra cor ou tamanho junta as duas peças no mesmo modelo. Outro produto só copia os dados.'],
    ['copiado', ['[name=preco]', '[name=custo]'], 'Já veio preenchido', 'Preço, custo, marca, linha e tipo foram copiados. Mude o que for diferente.'],
    ['proprio', '[name=qtd]', 'O que é só desta peça', 'A quantidade, a foto e o código de barras não são copiados. Preencha os desta peça.'],
  ],
  produto: [
    ['numeros', '.numeros', 'Os números da peça', 'Aqui estão o preço, quantas você tem, quanto custou e quanto ganha em cada uma.'],
    ['corrigir', ['[data-a=acertar]', '#tela [data-a=tirarSemVender]'], 'Acertar o estoque', 'Contou e deu diferente? Corrija a quantidade. Se usou ou quebrou, toque em Tirar sem vender.'],
    ['editar', '#tela [data-ir^="editar/"]', 'Editar', 'Mude nome, preço, foto ou qualquer dado. Para apagar, o botão fica no fim da ficha.'],
    ['parecido', '#tela [data-ir^="parecido/"]', 'Cadastrar parecido', 'Tem a mesma peça em outra cor ou tamanho? O app copia os dados e você muda só o necessário.'],
    ['foto', '.ver-foto', 'Foto grande', 'Abre a foto sem mostrar quanto custou. Dali você manda para a cliente.'],
    ['codigo', '[data-a=ligarCodigo]', 'Código de barras', 'Se a peça tem código, escaneie aqui para achar mais rápido depois.'],
    ['vender', '#base .bts', 'Vender ou dar entrada', 'Vender põe esta peça na sacola. Dar entrada soma as que chegaram.'],
  ],
  foto: [
    ['mandar', '[data-a=mandarFoto]', 'Mandar para a cliente', 'Vai a foto com o nome e o preço. O custo e o seu estoque nunca aparecem.'],
  ],
  kit: [
    ['numeros', '.numeros', 'Os números do kit', 'Aqui estão o preço, o seu lucro e quantos kits dá para montar com o que você tem.'],
    ['por', '[data-a=kitMaisScan]', 'Pôr mais um produto', 'Escaneie a peça e ela entra no kit. Depois toque em Salvar kit.'],
    ['vender', '#base .bts', 'Editar ou vender', 'Editar muda os produtos e o preço. Vender põe o kit na sacola.'],
  ],
  kitEditar: [
    ['nome', '[name=nome]', 'Nome do kit', 'Um nome fácil de lembrar, como Dia das Mães.'],
    ['itens', ['[data-a=kitScan]', '[data-a=kitNome]'], 'O que vai no kit', 'Escaneie ou procure pelo nome cada produto.'],
    ['preco', '[name=preco]', 'Preço do kit', 'Digite só os números: 7000 vira 70,00. Se deixar vazio, vale a soma dos produtos.'],
    ['salvar', '#base .pri', 'Salvar', 'Os produtos continuam soltos no estoque. Quando vender o kit, o app baixa cada um deles.'],
  ],
  entrada: [
    ['motivo', '#tela .chips', 'O que chegou', 'Compra ou reposição é mercadoria nova. Devolução de cliente é peça que voltou de uma venda.'],
    ['por', ['#tela [data-a=itemScan]', '#tela [data-a=itemNome]', '#tela [data-ir=novo]'], 'Pôr o que chegou', 'Pode escanear a caixa inteira, uma peça atrás da outra. O que ainda não tem cadastro fica anotado para você cadastrar.'],
    ['item', '.it', 'Quantidade, valor e validade', 'Confira quantas chegaram e quanto custou cada uma. Se tiver validade, escreva mês e ano, como 01/28.'],
    ['confirmar', '#base [data-a=confirmar]', 'Confirmar entrada', 'Só depois deste toque as peças entram no estoque.'],
  ],
  tirar: [
    ['motivo', ['.motivos', '.motivos + .nota'], 'Por que saiu', 'Uso próprio aparece à parte. Perda ou quebra diminui o lucro. Devolução ao fornecedor só tira do estoque.'],
    ['achar', ['#tela [data-a=itemScan]', '#tela .busca'], 'Achar o produto', 'Escaneie ou escreva um pedaço do nome.'],
    ['tirar', '#res .it', 'Marcar quantas saíram', 'Toque em Tirar. Depois use − e + para acertar a quantidade.'],
    ['confirmar', '#base [data-a=confirmar]', 'Confirmar', 'As peças só saem do estoque depois deste toque.'],
  ],
  compras: [
    ['para', '#tela h1', 'Para que serve', 'O app olha o que você vende e o que tem, e diz o que comprar e quanto.'],
    ['periodo', '#tela .seg', 'Comprar para durar', 'Escolha por quanto tempo a compra deve durar. Quanto maior o tempo, mais peças ele sugere.'],
    ['item', '.compra', 'Marcar o que vai comprar', 'Marque o produto e, se quiser, mude a quantidade.'],
    ['nao', '[data-a=naoRepor]', 'Não vou repor', 'Tira o produto desta lista e dos avisos.'],
    ['todos', '.compra-todos', 'Marcar tudo', 'Marca ou desmarca a lista inteira de uma vez.'],
    ['mandar', '#base .bts', 'Mandar a lista', 'Copie ou mande no WhatsApp só o que está marcado.'],
  ],
  tipos: [
    ['criar', '#base [data-a=criarTipo]', 'Criar tipo', 'Para o que não cabe nos tipos do app, como bolsas ou velas.'],
    ['seu', '[data-a=mexerTipo]', 'Mudar ou apagar', 'Toque em um tipo seu para mudar o nome. Só dá para apagar se nenhum produto usa.'],
  ],
  marcas: [
    ['nova', '#base [data-a=novaMarca]', 'Nova marca', 'Cadastre as marcas que você vende. No cadastro do produto, é só escolher.'],
    ['abrir', '#tela button.rg', 'Abrir a marca', 'Toque para ver as linhas dela, mudar o nome ou apagar.'],
  ],
  marca: [
    ['linha', '#base [data-a=novaLinha]', 'Nova linha', 'Cadastre as linhas desta marca, como Renew na Avon.'],
    ['mudar', '[data-a=mudarMarca]', 'Mudar o nome', 'O nome muda também em todos os produtos desta marca.'],
    ['mexer', '[data-a=mexerLinha]', 'Mexer na linha', 'Toque na linha para mudar o nome. Só dá para apagar se nenhum produto usa.'],
  ],
  clientes: [
    ['nova', '#base .pri', 'Nova cliente', 'Guarde o nome e o telefone. Na venda, é só tocar no nome dela.'],
    ['busca', '.busca', 'Buscar', 'Escreva um pedaço do nome.'],
    ['ficha', '#res .rg', 'Abrir a ficha', 'Toque na cliente para ver o que ela já comprou.'],
    ['ordem', '.ordem', 'Mudar a ordem', 'Veja primeiro quem mais comprou ou quem está há mais tempo sem comprar.'],
    ['repor', '[data-ir=repor]', 'Quem chamar para repor', 'Mostra quem comprou creme ou perfume há algum tempo e pode estar precisando de outro.'],
  ],
  cliente: [
    ['numeros', '.numeros', 'Quanto ela já comprou', 'Aqui estão o valor total e quantas compras ela fez.'],
    ['zap', '#tela a[href*="wa.me"]', 'Chamar no WhatsApp', 'Abre a conversa com ela. Você lê a mensagem e envia.'],
    ['editar', '#tela [data-ir^="clienteEditar/"]', 'Editar cliente', 'Mude o nome, o telefone ou a observação.'],
    ['compras', '#tela [data-a=verOp]', 'As compras dela', 'Toque em uma compra para ver o que ela levou.'],
    ['venda', '#base .pri', 'Nova venda', 'Começa uma venda já com o nome dela.'],
  ],
  clienteEditar: [
    ['telefone', '[name=telefone]', 'Telefone com DDD', 'Com o DDD, a ficha dela ganha o botão do WhatsApp.'],
    ['obs', '[name=obs]', 'Observação', 'Anote o que ajuda na venda, como aro do anel ou perfume preferido.'],
  ],
  repor: [
    ['para', '#tela h1', 'Para que serve', 'Mostra quem comprou creme ou perfume entre 1 e 6 meses atrás. Já pode estar acabando.'],
    ['chamar', '[data-a=abriuConversa]', 'Chamar no WhatsApp', 'Abre a conversa com uma mensagem pronta. Você lê, muda se quiser e envia.'],
  ],
  vendas: [
    ['periodo', ['#tela .seg', '.anda'], 'Escolher o período', 'Veja por mês, por ano ou tudo. As setas vão para o período de antes ou de depois.'],
    ['lucro', '.lucro', 'Quanto você ganhou', 'É o que sobrou depois de descontar o que as peças custaram.'],
    ['historico', ['#tela [data-ir=historico]', '#tela [data-ir=mais]'], 'Histórico e Backup', 'Histórico mostra tudo o que entrou e saiu. Backup guarda uma cópia dos seus dados.'],
    ['conta', '.lucro ~ .conta', 'De onde vem o lucro', 'O que você vendeu, menos o que custou e o que se perdeu.'],
    ['grafico', '.colunas', 'Mês a mês', 'Compare quanto vendeu em cada mês. Toque em uma coluna para abrir aquele mês.'],
    ['vendidos', ['[data-a=ordem][data-c=qtd]', '[data-a=ordem][data-c=lucro]'], 'Mais vendidos', 'Veja por quantidade ou por lucro. Mais abaixo estão quem mais comprou e o que está parado.'],
    ['estoque', ['#agora', '#agora + .conta'], 'O que você tem hoje', 'Quantas peças estão no estoque, quanto custaram e quanto valem para venda.'],
  ],
  historico: [
    ['para', '#tela h1', 'Para que serve', 'Tudo o que entrou e saiu fica guardado aqui, por dia.'],
    ['filtro', '#tela .seg', 'Ver só uma parte', 'Toque em Vendas, Saídas ou Entradas para ver só aquilo.'],
    ['abrir', '#tela [data-a=verOp]', 'Ver ou desfazer', 'Toque para ver os detalhes. Se foi engano, dá para desfazer ali.'],
  ],
  avisos: [
    ['para', '#tela h1', 'Para que serve', 'Mostra o que está acabando e o que está perto de vencer.'],
    ['entrada', '[data-a=entrarCom]', 'Já comprou mais?', 'Toque em Dar entrada para somar as peças que chegaram.'],
    ['vender', '[data-a=venderProduto]', 'Perto de vencer', 'Venda antes da validade. O botão já põe a peça na sacola.'],
    ['compras', '#tela [data-ir=compras]', 'Lista de compras', 'Junta tudo o que falta e calcula quanto comprar.'],
  ],
  mais: [
    ['backup', '[data-a=backup]', 'Fazer backup', 'Seus dados ficam só neste celular. O backup é uma cópia para guardar fora dele, no Google Drive ou no WhatsApp. Faça toda semana.'],
    ['recuperar', 'label.bt', 'Recuperar', 'Trocou de celular? Escolha aqui o arquivo do último backup e tudo volta.'],
    ['tutorial', '#tutorialAjuda', 'Ver o tutorial de novo', 'Quando quiser, as explicações começam outra vez. E o botão ? explica só a tela em que você está.'],
  ],
};
