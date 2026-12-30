// Ponte com o Android. No navegador (para testar no computador) cada parte tem um substituto simples.
const P = () => window.Capacitor?.Plugins || {};

/** @returns codigo lido, null se cancelou, ou undefined se nao ha leitor (navegador) */
export async function escanear() {
  if (!P().Leitor) return undefined;
  return (await P().Leitor.escanear()).codigo ?? null;
}

// false so quando o Android responde que a camera nao esta liberada
export async function cameraLiberada() {
  try { const r = await P().Leitor?.checkPermissions?.(); return !r || r.camera === 'granted'; } catch { return true; }
}

const ERROS_VOZ = {
  permissao: 'O microfone está bloqueado. Libere em Configurações › Aplicativos › Meu Estoque › Permissões.',
  indisponivel: 'Este celular não tem reconhecimento de voz. Você pode escrever a frase.',
  idioma: 'Falta baixar o português para usar a voz sem internet. Veja em Backup e ajuda › Voz sem internet.',
  rede: 'A voz precisa de internet neste celular. Veja em Backup e ajuda › Voz sem internet, ou escreva a frase.',
  microfone: 'Não consegui usar o microfone. Veja se outro aplicativo está usando.',
  ocupado: 'O microfone está ocupado. Tente de novo.',
};
export const temVoz = () => !!P().DitadoVoz;

export async function ouvir({ aoTexto, aoEstado, aoErro }) {
  const v = P().DitadoVoz;
  const erro = (c) => aoErro(ERROS_VOZ[c] || 'Não consegui ouvir. Tente de novo ou escreva a frase.');
  let acabou;
  const fim = new Promise((r) => { acabou = r; });
  const ligados = await Promise.all([
    // texto vazio nunca apaga o que ja apareceu
    v.addListener('resultado', (r) => { if (r.texto) aoTexto(r.texto); }),
    v.addListener('fim', () => acabou()),
    v.addListener('estado', (r) => aoEstado(r.pronto)),
    v.addListener('erro', (r) => erro(r.codigo)),
  ]);
  const soltar = () => ligados.forEach((l) => l?.remove?.());
  try { await v.iniciar({ idioma: 'pt-BR' }); } catch (e) { soltar(); erro(e.message); return null; }
  return {
    async parar() { await v.parar().catch(() => {}); await Promise.race([fim, new Promise((r) => setTimeout(r, 3000))]); await v.encerrar().catch(() => {}); soltar(); },
    async cancelar() { await v.encerrar().catch(() => {}); soltar(); },
  };
}

export async function guardarArquivo(nome, texto) {
  const a = P().Arquivo;
  if (!a) {
    const l = document.createElement('a');
    l.href = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
    l.download = nome;
    l.click();
    setTimeout(() => URL.revokeObjectURL(l.href), 5000);
    return false;
  }
  const PARTE = 400000;
  for (let i = 0; i < texto.length || i === 0; ) {
    let fim = Math.min(i + PARTE, texto.length);
    // nao corta um caractere de dois codigos (emoji) ao meio
    if (fim < texto.length && /[\uD800-\uDBFF]/.test(texto[fim - 1])) fim++;
    await a.escrever({ nome, texto: texto.slice(i, fim), novo: i === 0 });
    i = fim;
    if (!texto.length) break;
  }
  return async () => {
    await a.compartilhar({ nome }); // no Android so volta quando a lista de aplicativos fecha
    // a pergunta nao pode aparecer atras do outro aplicativo
    if (document.visibilityState === 'hidden') await new Promise((ok) => document.addEventListener('visibilitychange', ok, { once: true }));
  };
}

// Foto pronta para a cliente: no Android abre o "compartilhar"; no navegador baixa o arquivo.
// texto (opcional) vai como legenda; no navegador nao ha para onde mandar.
export async function compartilharImagem(nome, dataUrl, texto = '') {
  const a = P().Arquivo;
  if (!a) {
    const l = document.createElement('a');
    l.href = dataUrl;
    l.download = nome;
    l.click();
    return;
  }
  await a.compartilharImagem({ nome, base64: dataUrl.slice(dataUrl.indexOf(',') + 1), texto });
}

// Lembretes agendados no proprio celular. No navegador nao ha notificacao: nada acontece.
export async function programarLembretes(lista) {
  try { await P().Avisos?.programar({ lista }); } catch { /* sem lembrete, mas a tela segue */ }
}

// liga, atualiza ou ({}) desliga a consulta de pedidos com o app fechado. false = nao deu, tentar de novo
export async function vigiarLoja(estado) {
  try { await P().Avisos?.vigiarLoja?.(estado); return true; } catch { return false; }
}

// true ou false; null quando nao ha plugin (navegador)
export async function avisosLiberados() {
  if (!P().Avisos) return null;
  try { return !!(await P().Avisos.estado()).liberado; } catch { return false; }
}

export async function pedirAvisos() {
  if (!P().Avisos) return null;
  try { return !!(await P().Avisos.pedir()).liberado; } catch { return false; }
}

// abrir(rota): a rota que abriu o app e as das proximas notificacoes tocadas
export async function aoTocarAviso(abrir) {
  const a = P().Avisos;
  if (!a) return;
  try {
    await a.addListener('abrir', (r) => { if (r?.rota) abrir(r.rota); });
    const { rota } = await a.rota();
    if (rota) abrir(rota);
  } catch { /* o app abre normalmente */ }
}
