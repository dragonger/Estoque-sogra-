// O que mudou em cada versao, com as palavras dela. Aparece uma vez depois de atualizar e fica em Backup e ajuda.
// A primeira da lista tem de ser a versao do aplicativo (o teste confere com o package.json).
// So entra o que ela usa: a loja online fica fora ate ser publicada.
export const NOVIDADES = [
  { versao: '1.19', itens: [
    ['Não perde o que você escreveu', 'Se sair do cadastro sem salvar, o app pergunta antes.'],
    ['Venda pela metade', 'O botão grande agora é “Continuar”. Apagar ficou menor.'],
    ['Para quem é a venda', 'O nome da cliente aparece embaixo, em Vender. Dá para tirar.'],
    ['Peça única sem alarme', 'Joia nova cadastrada com 1 unidade não aparece como “Acabando”. As que já estavam continuam como antes.'],
    ['Palavras mais claras', 'Em Produtos: “Custou”, “Se vender tudo, entra” e “Lucro”.'],
    ['Peça vencida', 'Em Avisos, o botão agora é “Tirar”, e não “Vender”.'],
  ] },
  { versao: '1.18', itens: [
    ['Resumo no WhatsApp', 'Depois da venda, mande para a cliente as peças, o total e o que ficou para pagar.'],
    ['Cadastrar outro', 'Salvou um produto? Já dá para cadastrar o próximo, sem voltar.'],
    ['Aviso de backup sempre à vista', 'Ele não fica mais escondido atrás dos outros avisos.'],
    ['Trocou de celular?', 'Com o app vazio, a primeira tela mostra como recuperar seus dados.'],
  ] },
  { versao: '1.17', itens: [
    ['Telefone arrumado sozinho', 'Digite só os números, com o DDD: os parênteses e o traço entram sozinhos.'],
    ['Avisos na hora', 'Nome repetido, preço menor que o custo ou telefone sem DDD: o aviso sai embaixo do campo.'],
    ['Cadastro mais curto', 'O que você usa pouco foi para “Mais opções”.'],
    ['Separar falando', 'Diga “separa um creme para a Maria” e o app abre o pedido para guardar.'],
    ['Backup mais seguro', 'Depois de mandar o arquivo, o app pergunta se ele foi mesmo.'],
  ] },
  { versao: '1.16', itens: [
    ['Cada compra com o seu custo', 'O lucro sai certo mesmo quando o preço de compra muda.'],
  ] },
  { versao: '1.15', itens: [
    ['Ditado corrigido', 'O que você fala não some mais.'],
  ] },
];
export const VERSAO = NOVIDADES[0].versao;

const numero = (v) => { const m = /^(\d+)\.(\d+)$/.exec(v || ''); return m ? m[1] * 1000 + +m[2] : null; };
/** O que mostrar a quem viu ate `vista`. Sem registro (versao antiga demais): so a mais nova. */
export function novasDesde(vista, lista = NOVIDADES) {
  const v = numero(vista);
  return v === null ? lista.slice(0, 1) : lista.filter((n) => numero(n.versao) > v);
}
