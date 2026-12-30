package br.com.meuestoque.app;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Uma consulta dos pedidos na loja. Roda fora da thread principal e nao escreve nada no log. */
final class PedidosRede {
    private static final int TEMPO = 10000;
    private static final int TEMPO_TOTAL = 60000;
    private static final int MAXIMO = 2 * 1024 * 1024;
    private static final int PAGINAS = 10;

    static final class Resposta {
        final boolean recusada; // 401: a chave nao vale mais
        final List<PedidosLogica.Pedido> pedidos;

        private Resposta(boolean recusada, List<PedidosLogica.Pedido> pedidos) {
            this.recusada = recusada;
            this.pedidos = pedidos;
        }
    }

    private volatile boolean parada;
    private volatile HttpsURLConnection conexao;

    /** Pode ser chamado da thread principal: fechar a conexao e rede, entao vai em outra thread. */
    void parar() {
        parada = true;
        HttpsURLConnection c = conexao;
        if (c != null) new Thread(c::disconnect).start();
    }

    boolean parada() {
        return parada;
    }

    /** IOException ou JSONException: nao deu desta vez. */
    Resposta buscar(String url, String slug, String chave, long depois) throws IOException, JSONException {
        String base = url.replaceAll("/+$", "");
        long prazo = System.nanoTime() + TEMPO_TOTAL * 1000000L;
        List<PedidosLogica.Pedido> pedidos = new ArrayList<>();
        for (int pagina = 0; pagina < PAGINAS; pagina++) {
            if (parada) throw new IOException("parada");
            HttpsURLConnection c = (HttpsURLConnection) new URL(base + "/v1/minha/pedidos?depois=" + depois).openConnection();
            conexao = c;
            try {
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(TEMPO);
                c.setReadTimeout(TEMPO);
                c.setUseCaches(false);
                c.setRequestProperty("Authorization", "Bearer " + slug + "." + chave);
                int codigo = c.getResponseCode();
                if (codigo == 401) return new Resposta(true, pedidos);
                if (codigo != 200) throw new IOException("resposta " + codigo);
                JSONObject r = new JSONObject(ler(c.getInputStream(), prazo));
                JSONArray lista = r.getJSONArray("pedidos");
                long ultimo = depois;
                for (int n = 0; n < lista.length(); n++) {
                    JSONObject p = lista.optJSONObject(n);
                    if (p == null) continue;
                    long seq = p.optLong("seq");
                    ultimo = Math.max(ultimo, seq);
                    pedidos.add(new PedidosLogica.Pedido(seq, p.isNull("nome") ? "" : p.optString("nome"), p.optString("estado")));
                }
                if (!r.optBoolean("mais") || ultimo == depois) break;
                depois = ultimo;
            } finally {
                conexao = null;
                c.disconnect();
            }
        }
        return new Resposta(false, pedidos);
    }

    private String ler(InputStream entrada, long prazo) throws IOException {
        try (InputStream e = entrada) {
            ByteArrayOutputStream tudo = new ByteArrayOutputStream();
            byte[] parte = new byte[8192];
            for (int n; (n = e.read(parte)) != -1; ) {
                if (parada || System.nanoTime() > prazo || tudo.size() + n > MAXIMO) throw new IOException("interrompida");
                tudo.write(parte, 0, n);
            }
            return tudo.toString("UTF-8");
        }
    }
}
