package br.com.meuestoque.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.service.notification.StatusBarNotification;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import java.util.Calendar;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Guarda os lembretes, mantem um alarme so (o do proximo) e mostra o que venceu. Nada vai para o log. */
public class AvisosReceptor extends BroadcastReceiver {
    static final String PREFS = "avisos";
    static final String EXTRA_ROTA = "aviso_rota";
    static final String EXTRA_ID = "aviso_id";
    private static final String CANAL = "pagamentos";
    private static final String DISPARAR = "br.com.meuestoque.app.AVISO";

    @Override
    public void onReceive(Context c, Intent i) {
        String acao = i == null ? null : i.getAction();
        if (acao == null) return;
        switch (acao) {
            case DISPARAR:
                atualizar(c, false);
                break;
            // celular desligado, app atualizado ou relogio mexido: so mostra o que e de hoje
            case Intent.ACTION_BOOT_COMPLETED:
            case Intent.ACTION_MY_PACKAGE_REPLACED:
                PedidosServico.garantir(c);
                atualizar(c, true);
                break;
            case Intent.ACTION_TIME_CHANGED:
            case Intent.ACTION_TIMEZONE_CHANGED:
                atualizar(c, true);
                break;
            default:
        }
    }

    /**
     * Troca a lista inteira. Do que ja passou, so mostra o de hoje que ainda estava guardado (o alarme atrasou),
     * para nao repetir aviso a cada abertura do app. Depois acerta o que esta na barra.
     */
    static synchronized void programar(Context c, JSONArray lista) {
        long agora = System.currentTimeMillis();
        JSONArray guardados = ler(c);
        JSONArray passados = new JSONArray();
        JSONArray futuros = new JSONArray();
        for (int n = 0; n < lista.length(); n++) {
            JSONObject item = lista.optJSONObject(n);
            if (item != null) (item.optLong("quando") > agora ? futuros : passados).put(item);
        }
        guardar(c, futuros);
        agendar(c, futuros);
        limparBarra(c, passados);
        for (int n = 0; n < passados.length(); n++) {
            JSONObject item = passados.optJSONObject(n);
            int hoje = dia(agora);
            if (dia(item.optLong("quando")) == hoje && doDia(guardados, hoje) != null) mostrar(c, item, false);
        }
    }

    private static JSONObject doDia(JSONArray lista, int dia) {
        for (int n = 0; n < lista.length(); n++) {
            JSONObject item = lista.optJSONObject(n);
            if (item != null && dia(item.optLong("quando")) == dia) return item;
        }
        return null;
    }

    // Quem ja pagou ou mudou o dia sai da barra. Se eram varias e sobrou alguem, o aviso e trocado sem som.
    private static void limparBarra(Context c, JSONArray devidos) {
        NotificationManager barra = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        for (StatusBarNotification visivel : barra.getActiveNotifications()) {
            // o Android cria um resumo proprio quando ha muitas: esse nao e nosso
            String rota = visivel.getTag();
            if (rota == null || !(rota.equals("receber") || rota.startsWith("cliente/"))) continue;
            JSONObject item = doDia(devidos, visivel.getId());
            CharSequence texto = visivel.getNotification().extras.getCharSequence(Notification.EXTRA_TEXT);
            if (item != null && rota.equals(item.optString("rota")) && item.optString("texto").contentEquals(texto == null ? "" : texto)) continue;
            barra.cancel(rota, visivel.getId());
            if (item != null) mostrar(c, item, true);
        }
    }

    private static synchronized void atualizar(Context c, boolean soDeHoje) {
        long agora = System.currentTimeMillis();
        JSONArray lista = ler(c);
        JSONArray resto = new JSONArray();
        JSONArray vencidos = new JSONArray();
        for (int n = 0; n < lista.length(); n++) {
            JSONObject item = lista.optJSONObject(n);
            if (item == null) continue;
            long quando = item.optLong("quando");
            if (quando > agora) resto.put(item);
            else if (!soDeHoje || dia(quando) == dia(agora)) vencidos.put(item);
        }
        guardar(c, resto);
        for (int n = 0; n < vencidos.length(); n++) mostrar(c, vencidos.optJSONObject(n), false);
        agendar(c, resto);
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static JSONArray ler(Context c) {
        try {
            return new JSONArray(prefs(c).getString("lista", "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    private static void guardar(Context c, JSONArray lista) {
        prefs(c).edit().putString("lista", lista.toString()).commit();
    }

    // Alarme inexato: nao pede permissao de alarme exato.
    private static void agendar(Context c, JSONArray lista) {
        AlarmManager alarmes = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent p = PendingIntent.getBroadcast(c, 0, new Intent(c, AvisosReceptor.class).setAction(DISPARAR),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        long proximo = Long.MAX_VALUE;
        for (int n = 0; n < lista.length(); n++) {
            JSONObject item = lista.optJSONObject(n);
            if (item != null) proximo = Math.min(proximo, item.optLong("quando"));
        }
        if (proximo == Long.MAX_VALUE) alarmes.cancel(p);
        else alarmes.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, proximo, p);
    }

    private static int dia(long quando) {
        Calendar d = Calendar.getInstance();
        d.setTimeInMillis(quando);
        return d.get(Calendar.YEAR) * 1000 + d.get(Calendar.DAY_OF_YEAR);
    }

    static void criarCanal(Context c) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationChannel canal = new NotificationChannel(CANAL, "Dia de pagar", NotificationManager.IMPORTANCE_DEFAULT);
        canal.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        c.getSystemService(NotificationManager.class).createNotificationChannel(canal);
    }

    // Uma notificacao por dia e por rota; na tela bloqueada aparece so o texto generico.
    private static void mostrar(Context c, JSONObject item, boolean semSom) {
        criarCanal(c);
        String titulo = item.optString("titulo");
        String texto = item.optString("texto");
        String rota = item.optString("rota");
        int id = dia(item.optLong("quando"));
        Intent abrir = new Intent(c, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP)
            .putExtra(EXTRA_ROTA, rota)
            .putExtra(EXTRA_ID, id + "-" + System.currentTimeMillis() + "-" + rota.hashCode());
        PendingIntent toque = PendingIntent.getActivity(c, (id + "|" + rota).hashCode(), abrir,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        int cor = ContextCompat.getColor(c, R.color.colorPrimary);
        Notification publica = new NotificationCompat.Builder(c, CANAL)
            .setSmallIcon(R.drawable.ic_aviso)
            .setColor(cor)
            .setContentTitle("Meu Estoque")
            .setContentText("Você tem um lembrete")
            .build();
        Notification aviso = new NotificationCompat.Builder(c, CANAL)
            .setSmallIcon(R.drawable.ic_aviso)
            .setColor(cor)
            .setContentTitle(titulo)
            .setContentText(texto)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(texto))
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setDefaults(semSom ? 0 : NotificationCompat.DEFAULT_SOUND)
            .setSilent(semSom)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setPublicVersion(publica)
            .setContentIntent(toque)
            .setAutoCancel(true)
            .build();
        try {
            NotificationManagerCompat.from(c).notify(rota, id, aviso);
        } catch (SecurityException e) {
            // sem permissao: nao ha o que mostrar
        }
    }
}
