// Foto grande do produto e a imagem pronta para mandar à cliente. Só nome, preço e o link da loja saem daqui:
// custo, ganho, estoque e reserva nunca aparecem nesta tela nem na imagem.

const LARGURA = 1080, ALTURA_MAX = 1440, MARGEM = 56;

const cor = (nome, reserva) => getComputedStyle(document.documentElement).getPropertyValue(nome).trim() || reserva;

async function carregar(src) {
  const i = new Image();
  i.src = src;
  await i.decode();
  return i;
}

// Quebra em no máximo duas linhas; o que sobra vira reticências. Palavra maior que a linha é cortada no meio.
function duasLinhas(x, texto, largura) {
  const cabe = (t) => x.measureText(t).width <= largura;
  const linhas = [];
  let resto = Array.from(texto.trim().replace(/\s+/g, ' '));
  while (resto.length && linhas.length < 2) {
    let n = 1;
    while (n < resto.length && cabe(resto.slice(0, n + 1).join(''))) n++;
    if (n < resto.length) {
      const espaco = resto.slice(0, n + 1).lastIndexOf(' ');
      if (espaco > 0) n = espaco;
    }
    linhas.push(resto.slice(0, n).join('').trim());
    resto = Array.from(resto.slice(n).join('').trim());
  }
  if (resto.length) {
    let ultima = Array.from(linhas[1]);
    while (ultima.length && !cabe(ultima.join('').trimEnd() + '…')) ultima.pop();
    linhas[1] = ultima.join('').trimEnd() + '…';
  }
  return linhas;
}

/** src: data URL da foto; preco: texto já formatado. Devolve um JPEG (data URL) com 1080 px de largura. */
export async function montarImagem({ src, nome, preco }) {
  const familia = '"Schibsted Grotesk", "Segoe UI", Roboto, sans-serif';
  const fonteNome = `600 48px ${familia}`, fontePreco = `900 100px ${familia}`;
  // sem a fonte a imagem ainda sai, com a do aparelho
  await Promise.all([document.fonts.load(fonteNome, nome + '…'), document.fonts.load(fontePreco, preco)]).catch(() => {});
  const foto = await carregar(src);

  const natural = Math.round((LARGURA * foto.naturalHeight) / foto.naturalWidth);
  const alturaFoto = Math.max(1, Math.min(natural, ALTURA_MAX));
  const larguraFoto = natural > ALTURA_MAX ? Math.round((ALTURA_MAX * foto.naturalWidth) / foto.naturalHeight) : LARGURA;

  const tela = document.createElement('canvas');
  const x = tela.getContext('2d');
  x.font = fonteNome;
  const linhas = duasLinhas(x, nome, LARGURA - MARGEM * 2);
  tela.width = LARGURA;
  tela.height = alturaFoto + 44 + linhas.length * 60 + 156; // mexer no tamanho apaga o contexto: desenha depois

  x.fillStyle = '#fff';
  x.fillRect(0, 0, tela.width, tela.height);
  x.imageSmoothingQuality = 'high';
  x.drawImage(foto, Math.round((LARGURA - larguraFoto) / 2), 0, larguraFoto, alturaFoto);
  x.fillStyle = cor('--linha', '#e7e4e6');
  x.fillRect(0, alturaFoto, LARGURA, 3);

  x.textBaseline = 'alphabetic';
  x.fillStyle = cor('--tinta', '#171114');
  x.font = fonteNome;
  let y = alturaFoto + 36 + 46;
  for (const l of linhas) { x.fillText(l, MARGEM, y); y += 60; }
  x.fillStyle = cor('--cereja', '#94102f');
  x.font = fontePreco;
  x.fillText(preco, MARGEM, y + 66, LARGURA - MARGEM * 2);
  return tela.toDataURL('image/jpeg', 0.9);
}

// nome próprio a cada envio: o WhatsApp pode ainda estar lendo a imagem anterior
const nomeArquivo = (nome) => `${nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'produto'}-${Date.now().toString(36)}.jpg`;

/** Legenda que vai com a imagem; '' quando a peça não pode ser pedida pela loja agora. */
export const textoDaFoto = (nome, preco, link) => (link ? `${nome}, ${preco}. Para pedir pela loja: ${link}`.replace(/\u00a0/g, ' ') : '');

/** d: apoio de tela que vem de app.js. Acrescenta a tela foto em T e a ação mandarFoto em A. */
export function ligarFoto(d) {
  const { T, A, I, h, tela, reais, produto, fotos, corTipo, avisar, tentar, nativo, loja } = d;
  // o link é um extra: se der errado, a foto vai sozinha
  const linkDe = (id) => { try { return loja().linkDaPeca(id) || ''; } catch (e) { console.error('link:', e); return ''; } };
  const oQueVai = (link) => (link ? 'Vai a foto com o link para pedir.' : 'Vai só a foto.');

  T.foto = (id) => {
    const p = produto(id);
    if (!p) return T.sumiu();
    const src = fotos.get(id);
    const fechar = h`<button type="button" class="bt" data-a="voltar">Fechar</button>`;
    const preco = p.preco == null ? '' : h`<p class="vf-preco">${reais(p.preco)}</p>`;
    const mandar = p.preco == null
      ? h`<p class="vf-falta">Para mandar à cliente, ponha o preço no produto.</p>`
      : h`<p class="vf-leva" role="status">${oQueVai(linkDe(id))}</p><button type="button" class="bt pri" data-a="mandarFoto" data-id="${id}">${I.zap}Mandar para cliente</button>`;
    return h`<div class="vf" style="--c:${corTipo(p.categoria)}">
      <div class="vf-palco">${src ? h`<img src="${src}" alt="Foto de ${p.nome}">` : h`<p>Este produto ainda não tem foto.</p>`}</div>
      <div class="vf-texto"><h1>${p.nome}</h1>${preco}</div>
      <div class="vf-acoes">${fechar}${src ? mandar : ''}</div>
    </div>`;
  };

  A.mandarFoto = ({ id }) => tentar(async () => {
    const p = produto(id), src = fotos.get(id);
    if (!p || !src || p.preco == null) return;
    try {
      const imagem = await montarImagem({ src, nome: p.nome, preco: reais(p.preco) });
      // a loja pode ter mudado com esta tela aberta: o aviso acompanha o que vai
      const link = linkDe(id), aviso = tela.querySelector('.vf-leva');
      if (aviso) aviso.textContent = oQueVai(link);
      await nativo.compartilharImagem(nomeArquivo(p.nome), imagem, textoDaFoto(p.nome, reais(p.preco), link));
    } catch (e) {
      console.error('foto:', e);
      avisar('Não consegui mandar a foto. Tente de novo.');
    }
  });
}
