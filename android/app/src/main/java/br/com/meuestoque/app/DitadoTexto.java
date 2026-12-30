package br.com.meuestoque.app;

/**
 * Junta o que o reconhecedor manda. Sem nada do Android, para poder testar.
 * Regra: o que ja apareceu na tela nunca some. Cada aparelho termina a escuta de um jeito (segmentos,
 * resultado final, erro de silencio ou nada), e o final pode vir vazio.
 */
final class DitadoTexto {
    private final StringBuilder pronto = new StringBuilder(); // frases ja finalizadas, de todas as sessoes
    private String parcial = "";
    private boolean teveSegmento = false; // nesta sessao

    void limpar() {
        pronto.setLength(0);
        parcial = "";
        teveSegmento = false;
    }

    /** Vai comecar a ouvir de novo: o que estava pela metade fica. */
    void novaSessao() {
        fechar("");
        teveSegmento = false;
    }

    void parcial(String t) {
        t = limpo(t);
        if (!t.isEmpty()) parcial = t;
    }

    void segmento(String t) {
        fechar(t);
        teveSegmento = true;
    }

    /** Com segmentos, o final repete o que ja veio: so aproveita a sobra. Sem eles, o final e o texto. */
    void resultado(String t) {
        fechar(teveSegmento ? "" : t);
    }

    /** A escuta acabou sem texto final (silencio, erro, fim da sessao). */
    void fim() {
        fechar("");
    }

    String texto() {
        return parcial.isEmpty() ? pronto.toString() : pronto.length() == 0 ? parcial : pronto + " " + parcial;
    }

    private void fechar(String t) {
        t = limpo(t);
        if (t.isEmpty()) t = parcial;
        parcial = "";
        if (t.isEmpty()) return;
        if (pronto.length() > 0) pronto.append(' ');
        pronto.append(t);
    }

    private static String limpo(String t) {
        return t == null ? "" : t.trim();
    }
}
