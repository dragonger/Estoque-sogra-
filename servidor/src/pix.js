// Pix direto na chave da vendedora: confere o que o app manda e monta o copia e cola (BR Code estatico).
import { exigir, objeto } from './comum.js';
import { paraValor } from './mercadopago.js';

// ja vem normalizada do app: CPF, CNPJ, celular, chave aleatoria ou e-mail
const CHAVE = /^(\d{11}|\d{14}|\+55[1-9]\d{9,10}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
const email = (c) => c.length <= 77 && /^[!-~]+$/.test(c) && c === c.toLowerCase() && /^[^@]+@[^@]+\.[^@]+$/.test(c);
const letras = (v, max) => typeof v === 'string' && v.length <= max && /^[ -~]+$/.test(v) && v.trim() !== '';

export function lerPix(v) {
  if (v == null) return null;
  const { chave, nome, cidade } = objeto(v);
  exigir(typeof chave === 'string' && (CHAVE.test(chave) || email(chave)) && letras(nome, 25) && letras(cidade, 15), 400, 'pix');
  return { chave, nome, cidade };
}

/** CRC16-CCITT: polinomio 0x1021, comeca em 0xFFFF. */
export function crc16(t) {
  let c = 0xffff;
  for (const b of new TextEncoder().encode(t)) {
    c ^= b << 8;
    for (let i = 0; i < 8; i++) c = (c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1) & 0xffff;
  }
  return c.toString(16).toUpperCase().padStart(4, '0');
}

const campo = (id, v) => id + String(v.length).padStart(2, '0') + v;
export function copiaECola({ chave, nome, cidade }, valor, numero) {
  const t = campo('00', '01') + campo('26', campo('00', 'br.gov.bcb.pix') + campo('01', chave)) + campo('52', '0000') + campo('53', '986')
    + campo('54', paraValor(valor)) + campo('58', 'BR') + campo('59', nome) + campo('60', cidade) + campo('62', campo('05', `PEDIDO${numero}`)) + '6304';
  return t + crc16(t);
}
