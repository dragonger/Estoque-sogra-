/* Icones e desenhos dos produtos: copia fiel de ../a-vitrine.html (modelo escolhido), mais os contornos do catalogo. */
(() => {
const D = window.D, P = D.produto;
const svg = (d) => `<svg viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true">${d}</svg>`;
const I = {
  sacola: svg('<path d="M8 7V6a4 4 0 0 1 8 0v1h3.2l1.3 13.2a1.6 1.6 0 0 1-1.6 1.8H5.1a1.6 1.6 0 0 1-1.6-1.8L4.8 7zm2 0h4V6a2 2 0 0 0-4 0z"/>'),
  caixas: svg('<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="4"/><rect x="3" y="13" width="8" height="8" rx="4"/><rect x="13" y="13" width="8" height="8" rx="2"/>'),
  gente: svg('<circle cx="9" cy="8" r="4"/><path d="M1.5 21c0-4.2 3.3-7 7.5-7s7.5 2.8 7.5 7z"/><circle cx="17" cy="9" r="3"/><path d="M17.5 13.5c3 .2 5 2.5 5 5.5h-4.3c-.2-2.2-1-4-2.4-5.2z"/>'),
  barras: svg('<rect x="3" y="12" width="5" height="9" rx="1.5"/><rect x="9.5" y="3" width="5" height="18" rx="1.5"/><rect x="16" y="8" width="5" height="13" rx="1.5"/>'),
  lupa: svg('<path d="M10.5 3a7.5 7.5 0 0 1 6 12l4.6 4.6-2 2-4.6-4.6a7.5 7.5 0 1 1-4-14zm0 2.8a4.7 4.7 0 1 0 0 9.4 4.7 4.7 0 0 0 0-9.4z"/>'),
  mic: svg('<rect x="8.5" y="2" width="7" height="12" rx="3.5"/><path d="M5 11h2.2a4.8 4.8 0 0 0 9.6 0H19a7 7 0 0 1-5.9 6.9V21h3v1.5H8V21h3v-3.1A7 7 0 0 1 5 11z"/>'),
  scan: svg('<path d="M2 3h6v2.5H4.5V9H2zm14 0h6v6h-2.5V5.5H16zM2 15h2.5v3.5H8V21H2zm17.5 0H22v6h-6v-2.5h3.5zM6 8h2v8H6zm3.5 0h1.2v8H9.5zm2.7 0h2.5v8h-2.5zm4 0H18v8h-1.8z"/>'),
  mais: svg('<path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z"/>'),
  menos: svg('<rect x="4" y="10" width="16" height="4" rx="1"/>'),
  volta: svg('<path d="M11 4l2.6 2.6L10 10h11v4H10l3.6 3.4L11 20l-8-8z"/>'),
  certo: svg('<path d="M9.5 19.5l-7-7 3-3 4 4 9-9 3 3z"/>'),
  seta: '<svg class="seta" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 3l10 9-10 9-2.8-2.8L12 12 5.2 5.8z"/></svg>',
  sino: svg('<path d="M12 2a1.6 1.6 0 0 1 1.6 1.6v.5a6.5 6.5 0 0 1 4.9 6.4V15l2 3v1h-17v-1l2-3v-4.5a6.5 6.5 0 0 1 4.9-6.4v-.5A1.6 1.6 0 0 1 12 2zM9.5 20h5a2.5 2.5 0 0 1-5 0z"/>'),
  camera: svg('<path d="M8.5 4h7L17 6.5h3a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.5a2 2 0 0 1 2-2h3zM12 9a4.2 4.2 0 1 0 0 8.4A4.2 4.2 0 0 0 12 9z"/>'),
  imagem: svg('<path d="M4 3h16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm0 15h16l-5-7-4 5-2.5-3zM8 6.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/>')
};
Object.assign(I, {
  recibo: svg('<path d="M5 2h14a1.5 1.5 0 0 1 1.5 1.5V22l-3-2-2.7 2L12 20l-2.8 2-2.7-2-3 2V3.5A1.5 1.5 0 0 1 5 2zm2.5 5v2.2h9V7zm0 4.5v2.2h6v-2.2z"/>'),
  filtro: svg('<path d="M2 5h9.3a3 3 0 0 1 5.4 0H22v2.6h-5.3a3 3 0 0 1-5.4 0H2zm0 11.4h3.3a3 3 0 0 1 5.4 0H22V19H10.7a3 3 0 0 1-5.4 0H2z"/>'),
  zap: svg('<path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2zM8.3 7c.5 0 .8 0 1 .6l.8 1.9c.1.4 0 .7-.8 1.6.9 1.7 2.2 2.9 4 3.7.9-1.1 1.1-1.3 1.5-1.1l2 1c.4.2.500.4.400.9-.3 1.5-1.7 2.2-2.9 2-3.8-.6-7.1-3.6-7.8-7.3C6.3 8.7 7.1 7 8.3 7z"/>'),
  copiar: svg('<path d="M8 2h11a2 2 0 0 1 2 2v12h-2.6V4.6H8zM5 6.5h9.5a2 2 0 0 1 2 2V20a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8.5a2 2 0 0 1 2-2z"/>'),
  loja: svg('<path d="M4 3h16l2 6a3.3 3.3 0 0 1-2 3v9H4v-9a3.3 3.3 0 0 1-2-3zm2.6 10v5.4H12V13zm7.9 0v8H18v-8z"/>'),
  alerta: svg('<path d="M12 2l11 19H1zm-1.4 6.5l.4 6.5h2l.4-6.5zM12 16.3a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/>'),
  xis: svg('<path d="M5 2.5l7 7 7-7L21.5 5l-7 7 7 7-2.5 2.5-7-7-7 7L2.5 19l7-7-7-7z"/>'),
  relogio: svg('<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1.3 4.5h2.6v5l3.5 2.2-1.3 2.2-4.8-3z"/>')
});
const CAMPO = { Perfumes: 'var(--ceu)', Cremes: 'var(--agua)', Maquiagem: 'var(--coral)', Semijoias: 'var(--gema)', Joias: 'var(--cobalto)', Kits: 'var(--pistache)' };
const campo = (t) => CAMPO[t] || 'var(--pistache)';
const num = (id) => [...id].reduce((s, c) => s + c.charCodeAt(0), 0);
const sombra = (rx = 34, y = 110) => `<ellipse cx="60" cy="${y}" rx="${rx}" ry="5.5" fill="#000" opacity=".17"/>`;
function forma(p) {
  const n = p.nome.toLowerCase(), v = num(p.id) % 4;
  if (p.desenho === 'creme') {
    if (/facial|pote|noite/.test(n)) return sombra(42, 103) + '<path d="M20 60h80v26c0 10-8 16-18 16H38c-10 0-18-6-18-16z" fill="#23356e"/><path d="M70 60h30v26c0 10-8 16-18 16H70z" fill="#172550"/><rect x="24" y="35" width="72" height="26" rx="8" fill="#eef2fb"/><path d="M68 35h20c5 0 8 3 8 8v10c0 5-3 8-8 8H68z" fill="#bcc8e2"/><rect x="31" y="40" width="7" height="16" rx="3.5" fill="#fff"/><path d="M62 69a12 12 0 1 0 9 20 14 14 0 0 1-9-20z" fill="#ffd45c"/><circle cx="76" cy="73" r="2.5" fill="#ffd45c"/><rect x="27" y="68" width="5" height="22" rx="2.5" fill="#fff" opacity=".3"/>';
    if (/\d+ ?ml|hidratante|loção/.test(n)) return sombra(31) + '<path d="M40 13h25v9H52v5h-6v-5h-6z" fill="#3b1c10"/><rect x="55" y="20" width="10" height="12" fill="#5a2c18"/><rect x="46" y="29" width="28" height="11" rx="3" fill="#3b1c10"/><rect x="33" y="38" width="54" height="72" rx="18" fill="#a85a2c"/><path d="M68 38h1c11 0 18 7 18 18v36c0 11-7 18-18 18h-1z" fill="#86421c"/><rect x="33" y="59" width="54" height="35" fill="#fff6ea"/><path d="M68 59h19v35H68z" fill="#eadbc6"/><path d="M60 65c11 6 14 14 8 19-4 4-12 4-16 0-6-5-3-13 8-19z" fill="#7a3a17"/><path d="M52 84c5 3 11 3 16 0-2 6-14 6-16 0z" fill="#e8b77d"/><rect x="39" y="43" width="6" height="13" rx="3" fill="#fff" opacity=".5"/><rect x="39" y="98" width="6" height="6" rx="3" fill="#fff" opacity=".5"/>';
    const cor = ['#e8294c', '#d8481c', '#0b7d63', '#c2185b'][v];
    return sombra(29) + `<g transform="rotate(9 60 60)"><rect x="33" y="9" width="54" height="11" rx="2" fill="#f4f1ee"/><path d="M39 9v11M45 9v11M51 9v11M57 9v11M63 9v11M69 9v11M75 9v11M81 9v11" stroke="#d8d2cd" stroke-width="1.5"/><path d="M35 20h50l-7 68H42z" fill="#fff"/><path d="M66 20h19l-7 68H66z" fill="#e6e1dc"/><path d="M38.5 46h43l-3 31h-37z" fill="${cor}"/><path d="M66 46h15.5l-3 31H66z" fill="#000" opacity=".15"/><path d="M57 51c6 8 8 11 8 15a8 8 0 0 1-16 0c0-4 2-7 8-15z" fill="#fff"/><rect x="43" y="86" width="34" height="23" rx="5" fill="${cor}"/><path d="M63 86h9c3 0 5 2 5 5v13c0 3-2 5-5 5h-9z" fill="#000" opacity=".2"/><path d="M49 89v17M55 89v17" stroke="#fff" stroke-width="2" opacity=".45"/><rect x="43" y="25" width="5" height="17" rx="2.5" fill="#cfc8c2" opacity=".65"/></g>`;
  }
  if (p.desenho === 'perfume') {
    if (/femin/.test(n)) return sombra(34) + '<circle cx="60" cy="73" r="37" fill="#d5123f"/><path d="M60 36a37 37 0 0 1 0 74c14-8 21-23 21-37s-7-29-21-37z" fill="#a20b2e"/><rect x="50" y="28" width="20" height="12" rx="2" fill="#c8901a"/><circle cx="60" cy="18" r="14" fill="#ffd257"/><path d="M60 4a14 14 0 0 1 0 28c8-6 8-22 0-28z" fill="#d99d1f"/><circle cx="54" cy="14" r="3.5" fill="#fff6cf"/><rect x="40" y="68" width="40" height="18" rx="9" fill="#ffd257"/><circle cx="60" cy="77" r="4.5" fill="#d5123f"/><path d="M34 62c3-10 9-16 17-18" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".55"/>';
    const [a, b] = [['#14357d', '#0c2459'], ['#0d6b63', '#084a44'], ['#2d2a33', '#151318'], ['#a8481a', '#7f330e']][v];
    return sombra(33) + `<rect x="44" y="8" width="32" height="25" rx="5" fill="#f4f6fa"/><path d="M63 8h8c3 0 5 2 5 5v15c0 3-2 5-5 5h-8z" fill="#a4aebd"/><rect x="51" y="32" width="18" height="9" fill="#66708a"/><path d="M31 52c0-8 6-13 14-13h30c8 0 14 5 14 13v48c0 6-4 10-10 10H41c-6 0-10-4-10-10z" fill="${a}"/><path d="M68 39h7c8 0 14 5 14 13v48c0 6-4 10-10 10H68z" fill="${b}"/><path d="M31 73c10-7 19-7 29 0s19 7 29 0v17c-10 7-19 7-29 0s-19-7-29 0z" fill="#fff"/><path d="M68 78c8 3 14 1 21-5v17c-7 5-13 7-21 4z" fill="#d5dbe6"/><rect x="38" y="47" width="7" height="21" rx="3.5" fill="#fff" opacity=".45"/>`;
  }
  if (p.desenho === 'batom') {
    if (/rímel/.test(n)) return sombra(36) + '<rect x="31" y="42" width="32" height="68" rx="9" fill="#1d171a"/><rect x="49" y="42" width="14" height="68" rx="7" fill="#000" opacity=".55"/><rect x="31" y="56" width="32" height="22" fill="#fff"/><rect x="49" y="56" width="14" height="22" fill="#e2dcdf"/><path d="M39 67c5-6 12-6 17 0" stroke="#94102f" stroke-width="3" fill="none" stroke-linecap="round"/><rect x="36" y="31" width="22" height="12" rx="2" fill="#ffd257"/><g transform="rotate(14 82 60)"><rect x="75" y="66" width="16" height="44" rx="6" fill="#1d171a"/><rect x="80.5" y="30" width="5" height="38" fill="#6d666a"/><path d="M83 5v30M74 10h18M73 16h20M73 22h20M74 28h18M76 34h14" stroke="#1d171a" stroke-width="3.8" stroke-linecap="round"/></g><rect x="36" y="84" width="4" height="20" rx="2" fill="#fff" opacity=".35"/>';
    const c = ['#c60d2c', '#a80f3a', '#b8201a', '#8c0c20'][v];
    return sombra(38) + `<path d="M36 52V27c0-5 3-8 8-6l21 12c2 1 2 2 2 4v15z" fill="${c}"/><path d="M36 52V27c0-5 3-8 8-6l6 3.4V52z" fill="#fff" opacity=".25"/><rect x="33" y="50" width="37" height="17" rx="2" fill="#ffd257"/><rect x="56" y="50" width="14" height="17" fill="#cd9522"/><rect x="29" y="66" width="45" height="44" rx="7" fill="#1d171a"/><rect x="56" y="66" width="18" height="44" rx="6" fill="#000" opacity=".55"/><rect x="35" y="72" width="5" height="32" rx="2.5" fill="#fff" opacity=".35"/><rect x="79" y="55" width="25" height="55" rx="8" fill="#1d171a"/><rect x="93" y="55" width="11" height="55" rx="5" fill="#000" opacity=".55"/><rect x="79" y="96" width="25" height="5" fill="#ffd257"/><rect x="83" y="61" width="4" height="29" rx="2" fill="#fff" opacity=".35"/>`;
  }
  const escuro = p.tipo === 'Joias';
  const ouro = escuro ? '#ffc94d' : '#96600a', ouro2 = escuro ? '#d9930f' : '#6a3f00', luz = '#fff3c4';
  if (p.desenho === 'colar') {
    if (/pulseira/.test(n)) return sombra(42, 110) + `<ellipse cx="60" cy="50" rx="45" ry="32" fill="none" stroke="${ouro}" stroke-width="9"/><path d="M24 34c8-10 21-15 36-15" fill="none" stroke="${luz}" stroke-width="3" stroke-linecap="round"/><circle cx="22" cy="68" r="8" fill="#d5123f"/><circle cx="98" cy="68" r="8" fill="#0d7f72"/><path d="M36 76v10M60 82v10M84 76v10" stroke="${ouro2}" stroke-width="3"/><path d="M36 106c-12-8-12-20-5-20 3 0 5 4 5 4s2-4 5-4c7 0 7 12-5 20z" fill="#d5123f"/><path d="M60 88l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z" fill="#fff"/><circle cx="84" cy="96" r="11" fill="#fff"/><circle cx="84" cy="96" r="5" fill="#14357d"/>`;
    const gem = /cora/.test(n)
      ? '<path d="M60 112C37 98 33 84 38 75c6-9 18-8 22 1 4-9 16-10 22-1 5 9 1 23-22 37z" fill="#d5123f"/><path d="M60 76c4-9 16-10 22-1 5 9 1 23-22 37 10-13 13-24 0-36z" fill="#a20b2e"/><path d="M43 83c0-5 4-9 8-8" stroke="#fff" stroke-width="4.5" stroke-linecap="round" fill="none"/>'
      : '<circle cx="60" cy="90" r="21" fill="#fff"/><path d="M60 73l6 11 11 6-11 6-6 11-6-11-11-6 11-6z" fill="#4f8fe0"/><path d="M60 73v34l-6-11-11-6 11-6z" fill="#8fc2f5"/>';
    return `<path d="M18 7C20 46 40 71 60 73 80 71 100 46 102 7" fill="none" stroke="${ouro}" stroke-width="7" stroke-linecap="round" stroke-dasharray="1.5 8.5"/><path d="M18 7C20 46 40 71 60 73 80 71 100 46 102 7" fill="none" stroke="${ouro2}" stroke-width="2"/><circle cx="60" cy="74" r="5" fill="none" stroke="${ouro}" stroke-width="3.5"/>${gem}`;
  }
  if (p.desenho === 'brinco') {
    const argola = (x, y) => `<path d="M${x} ${y - 27}c-9 0-9-22 1-22 6 0 8 6 8 11" fill="none" stroke="${ouro2}" stroke-width="3" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="23" fill="none" stroke="${ouro}" stroke-width="11"/><path d="M${x + 16} ${y - 16}a23 23 0 0 1 0 33" fill="none" stroke="${ouro2}" stroke-width="11"/><path d="M${x - 21} ${y - 3}a21 21 0 0 1 13-17" fill="none" stroke="${luz}" stroke-width="3.5" stroke-linecap="round"/>`;
    return sombra(44) + argola(36, 60) + argola(84, 74);
  }
  return sombra(33, 111) + '<circle cx="60" cy="76" r="29" fill="none" stroke="#ffc94d" stroke-width="13"/><path d="M81 56a29 29 0 0 1-21 49" fill="none" stroke="#c98710" stroke-width="13"/><path d="M34 72a26 26 0 0 1 13-19" fill="none" stroke="#fff3c4" stroke-width="4" stroke-linecap="round"/><path d="M46 39h28l-8 13H54z" fill="#c98710"/><path d="M40 23l10-14h20l10 14-20 23z" fill="#fff"/><path d="M60 9h10l10 14-20 23 8-23z" fill="#a9d6fb"/><path d="M40 23h40" stroke="#6aa9e6" stroke-width="2"/><path d="M97 15l3 8 8 3-8 3-3 8-3-8-8-3 8-3zM19 40l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fff"/>';
}
const desenho = (p) => `<svg viewBox="0 0 120 120" aria-hidden="true">${forma(p)}</svg>`;
function dentroKit(k) {
  const itens = k.itens.map((i) => P(i.id)).slice(0, 3);
  const pos = [[[34, 8, 76]], [[6, 8, 68], [50, 6, 68]], [[-4, 12, 66], [27, -4, 70], [60, 12, 66]]][itens.length - 1];
  return sombra(52, 113) + itens.map((p, i) => { const [x, y, w] = pos[i]; return `<svg x="${x}" y="${y}" width="${w}" height="${w}" viewBox="0 0 120 120">${forma(p)}</svg>`; }).join('')
    + '<path d="M12 72h96v34c0 4-3 7-7 7H19c-4 0-7-3-7-7z" fill="#94102f"/><path d="M76 72h32v34c0 4-3 7-7 7H76z" fill="#6f0a22"/><rect x="8" y="66" width="104" height="12" rx="3" fill="#b31a3c"/><rect x="53" y="66" width="14" height="47" fill="#fff"/><path d="M60 72c-8-13-22-10-18-3 3 5 12 4 18 3zm0 0c8-13 22-10 18-3-3 5-12 4-18 3z" fill="#fff"/>';
}
const desenhoKit = (k) => `<svg viewBox="0 0 120 120" aria-hidden="true">${dentroKit(k)}</svg>`;
const miniP = (p) => `<span class="mini" style="--c:${campo(p.tipo)}">${desenho(p)}</span>`;
const miniK = (k) => `<span class="mini" style="--c:var(--pistache)">${desenhoKit(k)}</span>`;
/* ---------- catalogo sob encomenda: so o contorno, porque a peca ainda nao esta com ela ---------- */
const TRACO = {
  anel: '<circle cx="60" cy="76" r="33"/><circle cx="60" cy="76" r="23"/><path d="M44 30l8-12h16l8 12-16 17zM44 30h32M52 18l8 29 8-29"/>',
  brinco: '<circle cx="37" cy="66" r="22"/><circle cx="37" cy="66" r="13"/><path d="M37 44c-8-3-7-19 1-19 5 0 7 4 7 8"/><circle cx="85" cy="80" r="22"/><circle cx="85" cy="80" r="13"/><path d="M85 58c-8-3-7-19 1-19 5 0 7 4 7 8"/>',
  colar: '<path d="M20 12c2 36 20 56 40 58 20-2 38-22 40-58"/><path d="M27 12c3 31 16 48 33 50 17-2 30-19 33-50"/><circle cx="60" cy="76" r="5"/><path d="M60 82l14 14-14 16-14-16zM46 96h28"/>',
  pulseira: '<ellipse cx="60" cy="50" rx="44" ry="29"/><ellipse cx="60" cy="50" rx="36" ry="21"/><path d="M42 77v9M60 80v8M78 77v9"/><circle cx="42" cy="94" r="8"/><path d="M60 88l9 9-9 11-9-11z"/><circle cx="78" cy="94" r="8"/>',
  creme: '<path d="M34 14h52v10H34zM37 24h46l-6 62H43zM43 86h34v20a4 4 0 0 1-4 4H47a4 4 0 0 1-4-4zM40 46h40M42 72h36M52 90v14M60 90v14M68 90v14"/>',
  perfume: '<rect x="46" y="10" width="28" height="22" rx="4"/><path d="M52 32h16v9H52z"/><rect x="31" y="41" width="58" height="68" rx="12"/><path d="M31 82c10-7 19-7 29 0s19 7 29 0"/>',
  batom: '<path d="M44 54V28c0-5 3-8 8-6l19 11c3 2 4 4 4 7v14zM40 54h39v14H40zM35 68h49v42H35zM35 80h49"/>'
};
const contorno = (tipo) => `<svg viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${TRACO[tipo] || TRACO.colar}</svg>`;
const cenaPresente = () => `<svg viewBox="-20 -18 160 150" aria-hidden="true"><g fill="#fff"><path d="M-6 20l3 9 9 3-9 3-3 9-3-9-9-3 9-3zM126 6l4 11 11 4-11 4-4 11-4-11-11-4 11-4z"/></g><g fill="#94102f"><circle cx="12" cy="-4" r="4"/><circle cx="-10" cy="72" r="3"/></g><g fill="#ffc62b"><circle cx="60" cy="-10" r="4.5"/><circle cx="134" cy="46" r="3.5"/></g>${dentroKit(D.kit('k2'))}</svg>`;
window.Desenhos = { I, campo, desenho, desenhoKit, miniP, miniK, contorno, cenaPresente };
})();
