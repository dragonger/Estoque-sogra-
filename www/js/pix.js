// Chave Pix da vendedora. Sem tela, sem banco e sem rede: tudo aqui e testado em testes/pix.test.js.
// Ela escolhe o tipo, porque 11 numeros podem ser CPF ou celular.
export const TIPOS_PIX = { celular: 'Celular', cpf: 'CPF', cnpj: 'CNPJ', email: 'E-mail', aleatoria: 'Chave aleatória' };
export const MAX_NOME = 25, MAX_CIDADE = 15;

// digito verificador de CPF e CNPJ: resto por 11 da soma com pesos
function digito(numeros, pesos) {
  const r = pesos.reduce((s, p, i) => s + p * numeros[i], 0) % 11;
  return r < 2 ? 0 : 11 - r;
}
const faixa = (de, ate) => Array.from({ length: de - ate + 1 }, (_, i) => de - i);
const PESOS = { cpf: [faixa(10, 2), faixa(11, 2)], cnpj: [[...faixa(5, 2), ...faixa(9, 2)], [...faixa(6, 2), ...faixa(9, 2)]] };
function documento(texto, tipo, tamanho) {
  if (!/^[\d\s./-]+$/.test(texto)) return null;
  const d = texto.replace(/\D/g, '');
  if (d.length !== tamanho || /^(\d)\1+$/.test(d)) return null;
  const n = [...d].map(Number);
  return PESOS[tipo].every((pesos) => digito(n, pesos) === n[pesos.length]) ? d : null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const REGRAS = {
  celular: (t) => {
    if (!/^[\d\s()+.-]+$/.test(t)) return null;
    let d = t.replace(/\D/g, '').replace(/^0+/, '');
    // com 12 ou 13 numeros, o 55 da frente e o do pais (o DDD 55 tem so 11)
    if (d.length > 11 && d.startsWith('55')) d = d.slice(2);
    // so celular: DDD e 9 numeros comecando com 9
    return /^[1-9]\d9\d{8}$/.test(d) ? '+55' + d : null;
  },
  cpf: (t) => documento(t, 'cpf', 11),
  cnpj: (t) => documento(t, 'cnpj', 14),
  email: (t) => {
    const e = t.toLowerCase();
    return e.length <= 77 && /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(e) ? e : null;
  },
  aleatoria: (t) => {
    let c = t.toLowerCase().replace(/\s+/g, '');
    if (/^[0-9a-f]{32}$/.test(c)) c = c.replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
    return UUID.test(c) ? c : null;
  },
};
const ERROS = {
  celular: 'Confira o número: DDD e mais 9 números, começando com 9. Exemplo: 11 98888-7777.',
  cpf: 'Esse CPF não confere. Veja os 11 números.',
  cnpj: 'Esse CNPJ não confere. Veja os 14 números.',
  email: 'Esse e-mail não está certo. Confira letra por letra.',
  aleatoria: 'Essa chave aleatória não está completa. Copie de novo no aplicativo do banco.',
};

/** A chave no formato que o banco entende, ou erro com a frase para a tela. */
export function normalizarChave(tipo, texto) {
  if (!Object.hasOwn(REGRAS, tipo)) throw new Error('Escolha o tipo da chave.');
  const t = String(texto ?? '').trim();
  if (!t) throw new Error('Escreva a sua chave Pix.');
  const chave = REGRAS[tipo](t);
  if (!chave) throw new Error(ERROS[tipo]);
  return chave;
}

/** Como ela reconhece a chave. */
export function formatarChave(tipo, chave) {
  if (tipo === 'celular') return chave.replace(/^\+55(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3');
  if (tipo === 'cpf') return chave.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  if (tipo === 'cnpj') return chave.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  return chave;
}

/** Tipo de uma chave ja normalizada (a que volta do servidor), ou null. */
export function tipoDe(chave) {
  if (typeof chave !== 'string') return null;
  if (/^\+55[1-9]\d{9,10}$/.test(chave)) return 'celular';
  if (/^\d{11}$/.test(chave)) return 'cpf';
  if (/^\d{14}$/.test(chave)) return 'cnpj';
  if (UUID.test(chave)) return 'aleatoria';
  return chave.length <= 77 && chave === chave.toLowerCase() && /^[!-~]+@[!-~]+$/.test(chave) ? 'email' : null;
}

/** O banco so aceita letra sem acento no nome e na cidade. */
const limpo = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').replace(/[^ -~]/g, '').trim();
export const semAcentoPix = (t, max) => limpo(t).slice(0, max).trim();
/** Nome comprido termina numa palavra inteira: a cliente compara com o que o banco mostra. */
export function nomePix(t) {
  const n = limpo(t);
  if (n.length <= MAX_NOME) return n;
  const corte = n.lastIndexOf(' ', MAX_NOME);
  const inteiro = corte > 0 ? n.slice(0, corte).replace(/( (de|da|do|das|dos|e))+$/i, '') : '';
  return inteiro || n.slice(0, MAX_NOME).trim();
}

/** O que o servidor recebe (e devolve): so chave, nome e cidade. null se algo nao serve. */
export function pixDaVitrine(pix) {
  if (!pix || !tipoDe(pix.chave)) return null;
  const nome = nomePix(pix.nome), cidade = semAcentoPix(pix.cidade, MAX_CIDADE);
  return nome && cidade ? { chave: pix.chave, nome, cidade } : null;
}
/** Para guardar neste celular o que veio do servidor. */
export function pixDoServidor(pix) {
  const p = pixDaVitrine(pix);
  return p ? { tipo: tipoDe(p.chave), ...p } : null;
}
