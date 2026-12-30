package br.com.meuestoque.app;

import android.Manifest;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.IOException;
import org.json.JSONArray;
import org.json.JSONException;

/** Lembretes no proprio celular, sem internet. A rota da notificacao tocada volta por rota() ou pelo evento "abrir". */
@CapacitorPlugin(name = "Avisos", permissions = { @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = "avisos") })
public class AvisosPlugin extends Plugin {
    private String pendente;

    @Override
    public void load() {
        AvisosReceptor.criarCanal(getContext());
        PedidosServico.criarCanal(getContext());
    }

    @PluginMethod
    public void programar(PluginCall call) {
        JSArray lista = call.getArray("lista");
        if (lista == null) {
            call.reject("lista");
            return;
        }
        AvisosReceptor.programar(getContext(), lista);
        call.resolve();
    }

    // Sem url, slug e chave ({}): para de vigiar e apaga o que guardou.
    @PluginMethod
    public void vigiarLoja(PluginCall call) {
        String url = call.getString("url"), slug = call.getString("slug"), chave = call.getString("chave");
        if (!PedidosLogica.lojaValida(url, slug, chave)) {
            PedidosServico.desligar(getContext());
            if (url == null && slug == null && chave == null) call.resolve();
            else call.reject("loja");
            return;
        }
        try {
            // optLong: o getLong do Capacitor recusa numero pequeno (chega como Integer)
            PedidosServico.vigiar(getContext(), url, slug, chave, call.getData().optLong("cursor"));
            call.resolve();
        } catch (IOException | JSONException e) {
            call.reject("loja");
        }
    }

    private boolean precisaPedir() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && getPermissionState("avisos") != PermissionState.GRANTED;
    }

    @PluginMethod
    public void estado(PluginCall call) {
        JSObject r = new JSObject();
        r.put("liberado", !precisaPedir() && NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
        call.resolve(r);
    }

    @PluginMethod
    public void pedir(PluginCall call) {
        if (precisaPedir()) requestPermissionForAlias("avisos", call, "aoPedirPermissao");
        else estado(call);
    }

    @PermissionCallback
    private void aoPedirPermissao(PluginCall call) {
        estado(call);
    }

    // O Capacitor chama isto tambem na abertura do app, com o intent que criou a Activity.
    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        String rota = consumir(intent);
        if (rota == null) return;
        if (hasListeners("abrir")) {
            JSObject r = new JSObject();
            r.put("rota", rota);
            notifyListeners("abrir", r);
        } else {
            synchronized (this) {
                pendente = rota;
            }
        }
    }

    // Cada toque vale uma vez: os ids usados ficam guardados, porque o Android reentrega o intent
    // antigo quando recria a Activity. Reabrir pelos recentes tambem nao conta.
    private String consumir(Intent intent) {
        if (intent == null || (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return null;
        String rota = intent.getStringExtra(AvisosReceptor.EXTRA_ROTA);
        String id = intent.getStringExtra(AvisosReceptor.EXTRA_ID);
        if (rota == null || rota.isEmpty() || id == null) return null;
        SharedPreferences p = getContext().getSharedPreferences(AvisosReceptor.PREFS, 0);
        JSONArray usados;
        try {
            usados = new JSONArray(p.getString("usados", "[]"));
        } catch (JSONException e) {
            usados = new JSONArray();
        }
        for (int n = 0; n < usados.length(); n++) if (id.equals(usados.optString(n))) return null;
        usados.put(id);
        while (usados.length() > 30) usados.remove(0);
        p.edit().putString("usados", usados.toString()).apply();
        return rota;
    }

    @PluginMethod
    public synchronized void rota(PluginCall call) {
        JSObject r = new JSObject();
        r.put("rota", pendente == null ? JSObject.NULL : pendente);
        pendente = null;
        call.resolve(r);
    }
}
