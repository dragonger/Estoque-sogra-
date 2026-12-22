package br.com.meuestoque.app;

import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle estado) {
        registerPlugin(LeitorPlugin.class);
        registerPlugin(DitadoVozPlugin.class);
        registerPlugin(ArquivoPlugin.class);
        super.onCreate(estado);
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
}
