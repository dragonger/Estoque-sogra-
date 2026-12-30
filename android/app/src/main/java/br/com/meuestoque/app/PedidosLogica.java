package br.com.meuestoque.app;

import java.util.List;

/** Decide o que avisar sobre os pedidos da loja. Sem nada do Android, para poder testar. */
final class PedidosLogica {
    static final String TITULO = "Chegou pedido na loja";

    static final class Pedido {
        final long seq;
        final String nome;
        final String estado;

        Pedido(long seq, String nome, String estado) {
            this.seq = seq;
            this.nome = nome;
            this.estado = estado;
        }
    }

    static final class Novidade {
        final long maiorSeq;
        final String texto;

        Novidade(long maiorSeq, String texto) {
            this.maiorSeq = maiorSeq;
            this.texto = texto;
        }
    }

    private PedidosLogica() {}

    /** Na mesma loja o cursor nao volta: religar ou restaurar manda 0 por um instante. */
    static long cursorAGuardar(boolean mesmaLoja, long anterior, long novo) {
        return mesmaLoja ? Math.max(anterior, novo) : novo;
    }

    /** Conta tudo que o app ainda nao buscou (depois do cursor); null se nada passou do ja avisado. */
    static Novidade decidir(List<Pedido> pedidos, long cursor, long avisado) {
        int quantos = 0;
        Pedido ultimo = null;
        for (Pedido p : pedidos) {
            if (p.seq <= cursor || !"novo".equals(p.estado)) continue;
            quantos++;
            if (ultimo == null || p.seq > ultimo.seq) ultimo = p;
        }
        if (ultimo == null || ultimo.seq <= avisado) return null;
        if (quantos > 1) return new Novidade(ultimo.seq, "Você tem " + quantos + " pedidos esperando.");
        String nome = primeiroNome(ultimo.nome);
        return new Novidade(ultimo.seq, nome.isEmpty() ? "Chegou um pedido." : nome + " fez um pedido.");
    }

    // o nome vem de quem fez o pedido: so a primeira palavra, sem caractere de controle e curta
    static String primeiroNome(String nome) {
        if (nome == null) return "";
        StringBuilder r = new StringBuilder();
        for (int n = 0; n < nome.length() && r.length() < 30; ) {
            int c = nome.codePointAt(n);
            n += Character.charCount(c);
            if (Character.isWhitespace(c) || Character.isSpaceChar(c)) {
                if (r.length() > 0) break;
            } else if (!Character.isISOControl(c) && Character.getType(c) != Character.FORMAT) {
                r.appendCodePoint(c);
            }
        }
        return r.toString();
    }

    /** So https, e nada que quebre o endereco ou o cabecalho. */
    static boolean lojaValida(String url, String slug, String chave) {
        return url != null && url.startsWith("https://") && url.length() > 8 && limpo(url)
            && slug != null && slug.matches("[A-Za-z0-9_-]{1,100}")
            && chave != null && !chave.isEmpty() && chave.length() <= 500 && limpo(chave);
    }

    private static boolean limpo(String s) {
        for (int n = 0; n < s.length(); n++) if (s.charAt(n) <= ' ' || s.charAt(n) > '~') return false;
        return true;
    }
}
