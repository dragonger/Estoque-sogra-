package br.com.meuestoque.app;

import android.os.Bundle;
import android.os.Environment;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import java.io.File;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle estado) {
        registerPlugin(LeitorPlugin.class);
        registerPlugin(DitadoVozPlugin.class);
        registerPlugin(ArquivoPlugin.class);
        super.onCreate(estado);
        limparFotosDaCamera();
        // O botao voltar anda pelas telas do app; na tela inicial, so minimiza (nao fecha nada pela metade).
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                getBridge().getWebView().evaluateJavascript("window.voltarApp ? window.voltarApp() : false", r -> {
                    if (!"true".equals(r)) moveTaskToBack(true);
                });
            }
        });
    }

    // A camera deixa a foto original, grande, na pasta do app. O estoque guarda so a reduzida: apaga as de mais de um dia.
    private void limparFotosDaCamera() {
        File pasta = getExternalFilesDir(Environment.DIRECTORY_PICTURES);
        File[] fotos = pasta == null ? null : pasta.listFiles((d, nome) -> nome.startsWith("JPEG_"));
        if (fotos == null) return;
        long limite = System.currentTimeMillis() - 24L * 60 * 60 * 1000;
        for (File f : fotos) if (f.lastModified() < limite) f.delete();
    }
}
