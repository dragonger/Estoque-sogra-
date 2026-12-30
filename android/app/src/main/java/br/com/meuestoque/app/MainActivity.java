package br.com.meuestoque.app;

import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.view.ViewGroup;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import java.io.File;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle estado) {
        registerPlugin(LeitorPlugin.class);
        registerPlugin(DitadoVozPlugin.class);
        registerPlugin(ArquivoPlugin.class);
        registerPlugin(AvisosPlugin.class);
        super.onCreate(estado);
        limparFotosDaCamera();
        abrirEspacoParaOTeclado();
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

    // Com uma tela do app visivel, o aviso de pedido nao toca.
    @Override
    public void onStart() {
        super.onStart();
        PedidosServico.apareceu();
    }

    @Override
    public void onStop() {
        super.onStop();
        PedidosServico.sumiu();
    }

    // No Android 15+ o app ocupa a tela inteira e o Capacitor so desconta as barras do sistema: o teclado cobria o campo.
    // Isto toma o lugar do ajuste dele e desconta tambem o teclado. Antes do 15, o adjustResize do manifesto basta.
    private void abrirEspacoParaOTeclado() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) return;
        WebView pagina = getBridge().getWebView();
        ViewCompat.setOnApplyWindowInsetsListener(pagina, (v, medidas) -> {
            Insets i = medidas.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            ViewGroup.MarginLayoutParams m = (ViewGroup.MarginLayoutParams) v.getLayoutParams();
            m.setMargins(i.left, i.top, i.right, i.bottom);
            v.setLayoutParams(m);
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(pagina);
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
