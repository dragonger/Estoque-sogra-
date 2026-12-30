// Icones e desenho de cena, copiados da maquete aprovada (modelos/loja/desenhos.js).
const svg = (d) => `<svg viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true">${d}</svg>`;
export const I = {
  sacola: svg('<path d="M8 7V6a4 4 0 0 1 8 0v1h3.2l1.3 13.2a1.6 1.6 0 0 1-1.6 1.8H5.1a1.6 1.6 0 0 1-1.6-1.8L4.8 7zm2 0h4V6a2 2 0 0 0-4 0z"/>'),
  lupa: svg('<path d="M10.5 3a7.5 7.5 0 0 1 6 12l4.6 4.6-2 2-4.6-4.6a7.5 7.5 0 1 1-4-14zm0 2.8a4.7 4.7 0 1 0 0 9.4 4.7 4.7 0 0 0 0-9.4z"/>'),
  mais: svg('<path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z"/>'),
  menos: svg('<rect x="4" y="10" width="16" height="4" rx="1"/>'),
  volta: svg('<path d="M11 4l2.6 2.6L10 10h11v4H10l3.6 3.4L11 20l-8-8z"/>'),
  certo: svg('<path d="M9.5 19.5l-7-7 3-3 4 4 9-9 3 3z"/>'),
  zap: svg('<path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2zM8.3 7c.5 0 .8 0 1 .6l.8 1.9c.1.4 0 .7-.8 1.6.9 1.7 2.2 2.9 4 3.7.9-1.1 1.1-1.3 1.5-1.1l2 1c.4.2.500.4.400.9-.3 1.5-1.7 2.2-2.9 2-3.8-.6-7.1-3.6-7.8-7.3C6.3 8.7 7.1 7 8.3 7z"/>'),
  recibo: svg('<path d="M5 2h14a1.5 1.5 0 0 1 1.5 1.5V22l-3-2-2.7 2L12 20l-2.8 2-2.7-2-3 2V3.5A1.5 1.5 0 0 1 5 2zm2.5 5v2.2h9V7zm0 4.5v2.2h6v-2.2z"/>'),
  alerta: svg('<path d="M12 2l11 19H1zm-1.4 6.5l.4 6.5h2l.4-6.5zM12 16.3a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/>'),
  relogio: svg('<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1.3 4.5h2.6v5l3.5 2.2-1.3 2.2-4.8-3z"/>')
,
  coracao: svg('<path d="M12 21C5 16.6 2 13 2 8.9A5.4 5.4 0 0 1 12 6a5.4 5.4 0 0 1 10 2.9c0 4.1-3 7.7-10 12.1z"/>'),
  coracaoVazio: svg('<path d="M12 21C5 16.6 2 13 2 8.9A5.4 5.4 0 0 1 12 6a5.4 5.4 0 0 1 10 2.9c0 4.1-3 7.7-10 12.1zm0-3c5-3.4 7.4-6.2 7.4-9.1a2.8 2.8 0 0 0-5.4-1.1L12 10l-2-2.2a2.8 2.8 0 0 0-5.4 1.1c0 2.900 2.4 5.7 7.4 9.100z"/>'),
  pessoa: svg('<path d="M12 2.5a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM3 21.500c0-4.400 4-7 9-7s9 2.6 9 7z"/>'),
  copiar: svg('<path d="M8 2h11a2 2 0 0 1 2 2v12h-2.6V4.6H8zM5 6.5h9.5a2 2 0 0 1 2 2V20a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8.5a2 2 0 0 1 2-2z"/>'),
};
import { dentroKit } from './desenhos.js';
const PRESENTE = [{ id: 'p2', nome: 'Colar coração', desenho: 'colar', tipo: 'Semijoias' }, { id: 'p1', nome: 'Brinco argola', desenho: 'brinco', tipo: 'Semijoias' }, { id: 'p4', nome: 'Batom', desenho: 'batom', tipo: 'Maquiagem' }];
export const cenaPresente = () => `<svg viewBox="-20 -18 160 150" aria-hidden="true"><g fill="#fff"><path d="M-6 20l3 9 9 3-9 3-3 9-3-9-9-3 9-3zM126 6l4 11 11 4-11 4-4 11-4-11-11-4 11-4z"/></g><g fill="#94102f"><circle cx="12" cy="-4" r="4"/><circle cx="-10" cy="72" r="3"/></g><g fill="#ffc62b"><circle cx="60" cy="-10" r="4.5"/><circle cx="134" cy="46" r="3.5"/></g>${dentroKit(PRESENTE)}</svg>`;
