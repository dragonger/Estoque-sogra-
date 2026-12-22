package br.com.meuestoque.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/** Abre a camera e devolve { codigo } (null se a pessoa fechou). */
@CapacitorPlugin(name = "Leitor", permissions = { @Permission(strings = { Manifest.permission.CAMERA }, alias = "camera") })
public class LeitorPlugin extends Plugin {

    @PluginMethod
    public void escanear(PluginCall call) {
        if (getPermissionState("camera") != PermissionState.GRANTED) {
            requestPermissionForAlias("camera", call, "aoPedirPermissao");
            return;
        }
        startActivityForResult(call, new Intent(getContext(), LeitorActivity.class), "aoLer");
    }

    @PermissionCallback
    private void aoPedirPermissao(PluginCall call) {
        if (getPermissionState("camera") == PermissionState.GRANTED) escanear(call);
        else call.reject("permissao");
    }

    @ActivityCallback
    private void aoLer(PluginCall call, ActivityResult resultado) {
        if (call == null) return;
        Intent i = resultado.getData();
        String erro = i == null ? null : i.getStringExtra("erro");
        if (erro != null) {
            call.reject(erro);
            return;
        }
        JSObject r = new JSObject();
        String codigo = resultado.getResultCode() == Activity.RESULT_OK && i != null ? i.getStringExtra("codigo") : null;
        r.put("codigo", codigo == null ? JSObject.NULL : codigo);
        call.resolve(r);
    }
}
