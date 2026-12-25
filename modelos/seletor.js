// Faixa de trocar de modelo, no topo das seis páginas. Script clássico, carregado antes do app.
// Tudo fica num Shadow DOM, para não brigar com o CSS dos modelos.
(() => {
  const MODELOS = [['vitrine', 'Vitrine'], ['caderneta', 'Caderneta'], ['rotulo', 'Rótulo'], ['atual-1', 'Vinho'], ['atual-2', 'Petróleo'], ['atual-3', 'Gema']];
  const aqui = MODELOS.findIndex(([a]) => location.pathname.endsWith(`/${a}.html`));
  if (aqui < 0) return;
  localStorage.modeloUsado = MODELOS[aqui][0];
  const nome = MODELOS[aqui][1];
  const abrir = (i) => location.replace(MODELOS[(i + 6) % 6][0] + '.html');
  const inicio = () => location.replace('index.html');
  const seta = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

  const faixa = document.createElement('barra-modelos');
  const raiz = faixa.attachShadow({ mode: 'open' });
  raiz.innerHTML = `<style>
:host{all:initial;display:block}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
nav{display:flex;align-items:center;gap:4px;height:calc(48px + env(safe-area-inset-top));padding:env(safe-area-inset-top) max(4px,env(safe-area-inset-right)) 0 max(4px,env(safe-area-inset-left));background:#e9eaec;color:#1b1c1e;border-bottom:1px solid #c9cbcf;font:600 clamp(14px,.82rem,17px)/1.15 system-ui,Roboto,sans-serif}
button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;min-height:48px;touch-action:manipulation}
button:active{background:#d3d5d9}
button:focus-visible{outline:3px solid #1b1c1e;outline-offset:-4px}
.lado{flex:0 0 48px;height:47px;min-height:47px;display:grid;place-items:center;border-radius:8px}
svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
p{flex:1;min-width:0;margin:0;text-align:center}
p span{display:inline-block;white-space:nowrap}
.trocar{flex:none;height:47px;min-height:47px;padding:0;display:grid;place-items:center}
.trocar b{display:block;background:#1b1c1e;color:#fff;border-radius:8px;padding:7px 11px;font-weight:700}
.trocar:active{background:none}.trocar:active b{background:#45474c}
dialog{width:100%;max-width:640px;max-height:min(92%,100dvh);margin:auto auto 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom));border:0;border-radius:18px 18px 0 0;background:#fff;color:#1b1c1e;overflow:auto;overscroll-behavior:contain;font:500 1rem/1.3 system-ui,Roboto,sans-serif}
dialog::backdrop{background:#000a}
h2{margin:0 0 10px;font-size:1.2rem;line-height:1.2}
dialog button{display:flex;width:100%;align-items:center;gap:12px;min-height:56px;padding:8px 12px;text-align:left;border-radius:10px}
.um{border-bottom:1px solid #e1e2e5;border-radius:0}
.um i{flex:none;width:1.6em;font-style:normal;color:#54565b}
.um[aria-current]{background:#1b1c1e;color:#fff;border-radius:10px;font-weight:700}
.um[aria-current] i{color:#d5d6da}
.um[aria-current]::after{content:"aberto";margin-left:auto;font-size:.875rem;font-weight:500}
.todos,.fechar{justify-content:center;text-align:center;margin-top:10px;border:2px solid #1b1c1e;font-weight:700}
.fechar{border-color:transparent;margin-top:4px}
@media (prefers-reduced-motion:no-preference){
dialog[open]{animation:sobe .22s cubic-bezier(.16,1,.3,1)}
@keyframes sobe{from{transform:translateY(100%)}}
}
</style>
<nav aria-label="Trocar de modelo">
  <button class="lado" data-ir="${aqui - 1}" aria-label="Modelo anterior">${seta('m15 5-7 7 7 7')}</button>
  <p><span>${aqui + 1} de 6:</span> <span>${nome}</span></p>
  <button class="trocar" aria-haspopup="dialog"><b>Trocar</b></button>
  <button class="lado" data-ir="${aqui + 1}" aria-label="Próximo modelo">${seta('m9 5 7 7-7 7')}</button>
</nav>
<dialog aria-labelledby="titulo">
  <h2 id="titulo">Trocar de modelo</h2>
  ${MODELOS.map(([, n], i) => `<button class="um" data-ir="${i}"${i === aqui ? ' aria-current="page"' : ''}><i>${i + 1}</i>${n}</button>`).join('')}
  <button class="todos">Ver todos</button>
  <button class="fechar">Fechar</button>
</dialog>`;

  const folha = raiz.querySelector('dialog');
  raiz.addEventListener('click', (e) => {
    if (e.target === folha) { // fora da folha (fundo escuro)
      const r = folha.getBoundingClientRect();
      if (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right) folha.close();
      return;
    }
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.ir) return Number(b.dataset.ir) === aqui ? folha.close() : abrir(Number(b.dataset.ir));
    if (b.className === 'trocar') folha.showModal();
    else if (b.className === 'todos') inicio();
    else folha.close();
  });
  // o Esc fecha só esta folha; o app não precisa saber
  folha.addEventListener('keydown', (e) => { if (e.key === 'Escape') e.stopPropagation(); });
  document.body.prepend(faixa);

  // Voltar do Android: fecha a folha daqui; senão o app; na tela inicial dele, volta à escolha.
  addEventListener('load', () => {
    const doApp = window.voltarApp;
    window.voltarApp = () => {
      if (folha.open) { folha.close(); return true; }
      if (doApp?.()) return true;
      inicio();
      return true;
    };
  });
})();
