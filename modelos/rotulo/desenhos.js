// Desenhos do Rótulo (icones e produtos), tirados do desenho aprovado c-rotulo.html.
export const AZ = '#17306B';
export const IC = {
  balcao:'<path d="M3 10h18M5 10v10h14V10M4 10l1.5-5h13L20 10M9 20v-6h6v6"/>',
  estoque:'<path d="M3 21h18M3 12h18M7 12V8h3v4M14 12V5l2-2 2 2v7M6 21v-5h5v5M14 21v-4h4v4"/>',
  caixa:'<rect x="3" y="11" width="18" height="9" rx="1"/><path d="M6 11V7h12v4M9 4h6v3M9 16h6"/>',
  scan:'<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 8v8M11 8v8M14 8v8M17 8v8"/>',
  lupa:'<circle cx="11" cy="11" r="6.5"/><path d="m16 16 5 5"/>',
  mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/>',
  kit:'<path d="M4 10h16v11H4zM3 7h18v3H3zM12 7v14M12 7C9 7 7 6 7 4.5S10 2 12 7c2-5 5-4 5-2.5S15 7 12 7"/>',
  chegou:'<path d="M4 14v7h16v-7M12 3v12M7 10l5 5 5-5"/>', saiu:'<path d="M4 14v7h16v-7M12 15V3M7 8l5-5 5 5"/>',
  preco:'<path d="M3 12V3h9l9 9-9 9z"/><circle cx="8" cy="8" r="1.6"/>',
  voltar:'<path d="M20 12H5M11 5l-7 7 7 7"/>', tras:'<path d="m15 5-7 7 7 7"/>', frente:'<path d="m9 5 7 7-7 7"/>',
  mais:'<path d="M12 5v14M5 12h14"/>', menos:'<path d="M5 12h14"/>', certo:'<path d="m4 12 5 5L20 6"/>', x:'<path d="M6 6l12 12M18 6 6 18"/>',
  lapis:'<path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4"/>', alerta:'<path d="M12 3 2 21h20zM12 10v5M12 18v.1"/>',
  camera:'<path d="M3 8h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="13" r="3.5"/>',
  galeria:'<rect x="3" y="4" width="18" height="16" rx="1"/><path d="m3 17 5-5 4 4 3-3 6 6"/><circle cx="15.5" cy="9" r="1.5"/>',
  gente:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  relogio:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  nuvem:'<path d="M7 19h11a4 4 0 0 0 0-8 6 6 0 0 0-11.5-1.5A5 5 0 0 0 7 19zM12 17v-6M9 13.5l3-3 3 3"/>'
};
const TINTAS = {
  p1:['#F5B8B0','#FFFFFF',AZ,'#E6EBF9'], p2:['#2D4A93','#FFFFFF','#AEB8D6','#E6EBF9'], p3:['#C78A12','#F5B8B0','#C78A12','#FCE4E1'],
  p4:['#C4122F','#F5B8B0',AZ,'#FCE4E1'], p5:['#C78A12','#FFFFFF','#C78A12','#D8EEE5'], p6:['#C78A12','#9FD3F0','#C78A12','#E6EBF9'],
  p7:['#C96A2B','#FFFFFF','#0C5A43','#D8EEE5'], p8:['#F29A92','#FFFFFF','#C78A12','#FCE4E1'], p9:['#8E99AD','#D4546A','#8E99AD','#D8EEE5'],
  p10:['#2D4A93','#FFFFFF','#AEB8D6','#FCE4E1'], p11:['#C78A12','#FFFFFF','#C78A12','#E6EBF9'], p12:['#0C5A43','#F5B8B0',AZ,'#D8EEE5']
};
const etiqueta = (cx, cy, w, h, cor) => `<path d="M${cx-w/2+5} ${cy-h/2}h${w-10}q0 5 5 5v${h-10}q-5 0-5 5h${-(w-10)}q0-5-5-5v${-(h-10)}q5 0 5-5z" fill="${cor}" stroke="${AZ}" stroke-width="1.6"/><path d="M${cx-w/2+6} ${cy-h/6}h${w-12}M${cx-w/2+9} ${cy+h/6+1}h${w-18}" stroke="${AZ}" stroke-width="1.3"/><circle cx="${cx}" cy="${cy+1}" r="2" fill="${AZ}"/>`;
// p = { id, desenho, nome }. Produto novo ganha uma das tintas do mostruario pelo proprio id.
export const tinta = (id) => TINTAS[id] || Object.values(TINTAS)[[...String(id)].reduce((s, c) => s + c.charCodeAt(0), 0) % 12];
export function formas(p, traco = AZ) {
  const [c, r, t] = p.desenho === 'kit' ? ['#F5B8B0', '#fff', AZ] : tinta(p.id);
  const s = `stroke="${traco}" stroke-width="2.4" stroke-linejoin="round"`, n = p.nome.toLowerCase();
  if (p.desenho === 'creme') {
    if (/facial/.test(n)) return `<rect x="17" y="44" width="66" height="44" rx="14" fill="${c}" ${s}/><rect x="20" y="28" width="60" height="18" rx="5" fill="${t}" ${s}/><path d="M28 28v18M36 28v18M64 28v18M72 28v18" stroke="${AZ}" stroke-width="1.2"/>${etiqueta(50,66,48,28,r)}`;
    if (/hidratante/.test(n)) return `<path d="M50 14V8h20v6h-12v8h-8z" fill="${t}" ${s}/><rect x="42" y="20" width="16" height="10" fill="${t}" ${s}/><path d="M28 46q0-14 16-16h12q16 2 16 16v40q0 6-6 6H34q-6 0-6-6z" fill="${c}" ${s}/>${etiqueta(50,64,36,34,r)}`;
    return `<path d="M27 12h46l-7 66H34z" fill="${c}" ${s}/><path d="M28 18h44" ${s} fill="none"/><rect x="33" y="78" width="34" height="15" rx="3" fill="${t}" ${s}/>${etiqueta(50,46,32,34,r)}`;
  }
  if (p.desenho === 'perfume') {
    if (/femin/.test(n)) return `<circle cx="50" cy="16" r="10" fill="${t}" ${s}/><rect x="43" y="25" width="14" height="11" fill="${t}" ${s}/><path d="M50 35c22 0 36 14 36 31 0 18-14 27-36 27S14 84 14 66c0-17 14-31 36-31z" fill="${c}" ${s}/>${etiqueta(50,66,40,28,r)}<path d="M24 58q4-12 16-16" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    return `<rect x="36" y="7" width="28" height="18" rx="3" fill="${t}" ${s}/><rect x="42" y="25" width="16" height="10" fill="${t}" ${s}/><path d="M24 44l10-10h32l10 10v42l-7 7H31l-7-7z" fill="${c}" ${s}/>${etiqueta(50,65,40,32,r)}<path d="M30 48v32" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`;
  }
  if (p.desenho === 'colar') {
    const corrente = `<path d="M16 8c0 36 16 52 34 52s34-16 34-52" fill="none" stroke="${t}" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 6"/>`;
    if (/pulseira/.test(n)) return `<ellipse cx="50" cy="42" rx="36" ry="26" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round" stroke-dasharray="3 7"/><path d="M30 64v8M50 68v10M70 64v8" stroke="${c}" stroke-width="2.5"/><circle cx="30" cy="79" r="8" fill="${r}" ${s}/><path d="M50 76l9 10-9 9-9-9z" fill="#F5B8B0" ${s}/><path d="M70 71l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#C78A12" ${s}/>`;
    if (/cora/.test(n)) return `${corrente}<circle cx="50" cy="60" r="4" fill="none" stroke="${t}" stroke-width="3"/><path d="M50 93C28 79 28 63 39 63c6 0 9 4 11 8 2-4 5-8 11-8 11 0 11 16-11 30z" fill="#D4274A" ${s}/><path d="M36 71q1-4 5-4" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
    return `${corrente}<circle cx="50" cy="73" r="15" fill="${c}" ${s}/><circle cx="50" cy="73" r="9" fill="#EAF6FF" ${s}/><path d="M50 67v12M44 73h12" stroke="#5FA8D3" stroke-width="2"/>`;
  }
  if (p.desenho === 'brinco') {
    const a = (x) => `<circle cx="${x}" cy="28" r="6" fill="none" stroke="${traco}" stroke-width="2.4"/><circle cx="${x}" cy="58" r="20" fill="none" stroke="${traco}" stroke-width="10"/><circle cx="${x}" cy="58" r="20" fill="none" stroke="${c}" stroke-width="6"/><circle cx="${x}" cy="36" r="4.5" fill="#fff" ${s}/>`;
    return a(28) + a(72);
  }
  if (p.desenho === 'anel') return `<ellipse cx="50" cy="64" rx="29" ry="28" fill="none" stroke="${traco}" stroke-width="13"/><ellipse cx="50" cy="64" rx="29" ry="28" fill="none" stroke="${c}" stroke-width="8"/><path d="M36 22l8-11h12l8 11-14 18z" fill="${r}" ${s}/><path d="M36 22h28M44 11l-2 11 8 18 8-18-2-11" fill="none" stroke="${AZ}" stroke-width="1.5"/>`;
  if (p.desenho === 'batom') {
    if (/rímel/.test(n)) return `<g transform="rotate(14 50 50)"><rect x="24" y="30" width="22" height="62" rx="7" fill="${c}" ${s}/>${etiqueta(35,62,18,34,r)}<rect x="60" y="8" width="16" height="34" rx="5" fill="${t}" ${s}/><path d="M68 42v24M61 68h14M61 73h14M62 78h12M63 83h10M65 88h6" stroke="${traco}" stroke-width="3" stroke-linecap="round"/></g>`;
    return `<path d="M39 46V24q11-2 22-16v38z" fill="${c}" ${s}/><rect x="36" y="44" width="28" height="14" fill="#E2B340" ${s}/><rect x="31" y="56" width="38" height="37" rx="4" fill="${t}" ${s}/>${etiqueta(50,74,28,22,r)}`;
  }
  if (p.desenho === 'caixa') return `<path d="M18 34l32-16 32 16v44L50 94 18 78z" fill="${c}" ${s}/><path d="M18 34l32 16 32-16M50 50v44" fill="none" ${s}/>`;
  return `<rect x="16" y="46" width="68" height="46" rx="3" fill="#F5B8B0" ${s}/><rect x="11" y="34" width="78" height="15" rx="3" fill="#F5B8B0" ${s}/><path d="M43 34h14v58H43z" fill="${AZ}"/><path d="M50 33C38 33 22 28 24 17s20-3 26 16c6-19 24-27 26-16s-14 16-26 16z" fill="#C4122F" ${s}/>`;
}
