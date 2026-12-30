package br.com.meuestoque.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.util.AtomicFile;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Consulta a loja de tempos em tempos e avisa de pedido novo com o app fechado, sem Firebase.
 * Tudo que guarda (inclusive a chave da loja) fica num arquivo fora do backup. Nada vai para o log.
 */
public class PedidosServico extends JobService {
    private static final int TRABALHO = 7001;
    private static final long INTERVALO = 15 * 60 * 1000L;
    private static final String ARQUIVO = "loja_pedidos.json";
    private static final String CANAL = "pedidos_loja";
    // etiqueta propria: a limpeza dos lembretes de pagamento (AvisosReceptor) nao mexe nesta
    private static final String ETIQUETA = "pedidos_loja";
    private static final int ID = 1;
    private static final Object TRAVA = new Object();
    // telas do app visiveis agora (contado em onStart/onStop, sempre na thread principal)
    private static volatile int visiveis;

    private PedidosRede rede;

    static void apareceu() {
        visiveis++;
    }

    static void sumiu() {
        visiveis--;
    }

    /** Liga ou atualiza. So agenda se ainda nao ha trabalho, para nao zerar o relogio. */
    static void vigiar(Context c, String url, String slug, String chave, long cursor) throws IOException, JSONException {
        synchronized (TRAVA) {
            JSONObject antes = ler(c);
            boolean mesmaLoja = antes != null && url.equals(antes.optString("url")) && slug.equals(antes.optString("slug"));
            long avisado = mesmaLoja ? antes.optLong("avisado") : 0;
            cursor = PedidosLogica.cursorAGuardar(mesmaLoja, mesmaLoja ? antes.optLong("cursor") : 0, cursor);
            gravar(c, new JSONObject().put("url", url).put("slug", slug).put("chave", chave)
                .put("cursor", cursor).put("avisado", avisado));
            if (!mesmaLoja || cursor >= avisado) tirarDaBarra(c);
            agendar(c);
        }
    }

    static void desligar(Context c) {
        synchronized (TRAVA) {
            arquivo(c).delete();
            agendador(c).cancel(TRABALHO);
            tirarDaBarra(c);
        }
    }

    /** Depois de religar ou atualizar: refaz o trabalho se a loja esta vigiada e ele sumiu. */
    static void garantir(Context c) {
        synchronized (TRAVA) {
            if (ler(c) != null) agendar(c);
        }
    }

    private static JobScheduler agendador(Context c) {
        return (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
    }

    private static void agendar(Context c) {
        // getPendingJob so existe no Android 7; o minimo do app e o 6
        for (JobInfo j : agendador(c).getAllPendingJobs()) if (j.getId() == TRABALHO) return;
        agendador(c).schedule(new JobInfo.Builder(TRABALHO, new ComponentName(c, PedidosServico.class))
            .setPeriodic(INTERVALO)
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setPersisted(true)
            .build());
    }

    private static AtomicFile arquivo(Context c) {
        return new AtomicFile(new File(c.getNoBackupFilesDir(), ARQUIVO));
    }

    private static JSONObject ler(Context c) {
        try {
            return new JSONObject(new String(arquivo(c).readFully(), StandardCharsets.UTF_8));
        } catch (IOException | JSONException e) {
            return null;
        }
    }

    private static void gravar(Context c, JSONObject dados) throws IOException {
        AtomicFile a = arquivo(c);
        FileOutputStream saida = a.startWrite();
        try {
            saida.write(dados.toString().getBytes(StandardCharsets.UTF_8));
            a.finishWrite(saida);
        } catch (IOException e) {
            a.failWrite(saida);
            throw e;
        }
    }

    @Override
    public boolean onStartJob(JobParameters params) {
        Context c = getApplicationContext();
        PedidosRede esta = new PedidosRede();
        rede = esta;
        new Thread(() -> {
            try {
                rodada(c, esta);
            } catch (Exception e) {
                // sem rede ou resposta estranha: fica para a proxima rodada
            } finally {
                jobFinished(params, false);
            }
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        if (rede != null) rede.parar();
        return false;
    }

    private static void rodada(Context c, PedidosRede rede) throws IOException, JSONException {
        JSONObject loja;
        synchronized (TRAVA) {
            loja = ler(c);
            if (loja == null) agendador(c).cancel(TRABALHO);
        }
        if (loja == null) return;
        String url = loja.optString("url");
        String slug = loja.optString("slug");
        String chave = loja.optString("chave");
        if (!PedidosLogica.lojaValida(url, slug, chave)) return;
        PedidosRede.Resposta r = rede.buscar(url, slug, chave, loja.optLong("cursor"));
        synchronized (TRAVA) {
            // a loja pode ter sido desligada ou trocada enquanto a consulta estava na rede
            JSONObject agora = ler(c);
            if (rede.parada() || agora == null || !url.equals(agora.optString("url")) || !slug.equals(agora.optString("slug"))
                || !chave.equals(agora.optString("chave"))) return;
            if (r.recusada) {
                arquivo(c).delete();
                agendador(c).cancel(TRABALHO);
                return;
            }
            // com o app na frente ele mesmo mostra; sem permissao, nao marca: avisa quando liberarem
            if (visiveis > 0 || !podeAvisar(c)) return;
            PedidosLogica.Novidade n = PedidosLogica.decidir(r.pedidos, agora.optLong("cursor"), agora.optLong("avisado"));
            if (n == null) return;
            // grava antes de mostrar: se a gravacao falhar, nao fica repetindo o mesmo aviso
            gravar(c, agora.put("avisado", n.maiorSeq));
            mostrar(c, n);
        }
    }

    static void criarCanal(Context c) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationChannel canal = new NotificationChannel(CANAL, "Pedidos da loja", NotificationManager.IMPORTANCE_HIGH);
        canal.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        c.getSystemService(NotificationManager.class).createNotificationChannel(canal);
    }

    private static boolean podeAvisar(Context c) {
        if (!NotificationManagerCompat.from(c).areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true;
        criarCanal(c);
        return c.getSystemService(NotificationManager.class).getNotificationChannel(CANAL).getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    private static void tirarDaBarra(Context c) {
        NotificationManagerCompat.from(c).cancel(ETIQUETA, ID);
    }

    private static void mostrar(Context c, PedidosLogica.Novidade n) {
        Intent abrir = new Intent(c, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP)
            .putExtra(AvisosReceptor.EXTRA_ROTA, "pedidos")
            .putExtra(AvisosReceptor.EXTRA_ID, "pedidos-" + n.maiorSeq + "-" + System.currentTimeMillis());
        PendingIntent toque = PendingIntent.getActivity(c, "loja|pedidos".hashCode(), abrir,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        int cor = ContextCompat.getColor(c, R.color.colorPrimary);
        // tela bloqueada: sem nome de cliente
        Notification publica = new NotificationCompat.Builder(c, CANAL)
            .setSmallIcon(R.drawable.ic_aviso)
            .setColor(cor)
            .setContentTitle(PedidosLogica.TITULO)
            .setContentText("Abra o app para ver.")
            .build();
        Notification aviso = new NotificationCompat.Builder(c, CANAL)
            .setSmallIcon(R.drawable.ic_aviso)
            .setColor(cor)
            .setContentTitle(PedidosLogica.TITULO)
            .setContentText(n.texto)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setPublicVersion(publica)
            .setContentIntent(toque)
            .setAutoCancel(true)
            .build();
        try {
            NotificationManagerCompat.from(c).notify(ETIQUETA, ID, aviso);
        } catch (SecurityException e) {
            // sem permissao: nao ha o que mostrar
        }
    }
}
