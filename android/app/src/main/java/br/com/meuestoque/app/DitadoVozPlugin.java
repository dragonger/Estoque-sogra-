package br.com.meuestoque.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.ArrayList;

/**
 * Reconhecimento de voz nativo (veio do app da Retifica).
 *
 * Primeiro tenta o reconhecimento feito dentro do aparelho, que nao manda audio para fora e funciona sem
 * internet (Android 12+, com o portugues baixado). Se o aparelho nao tiver, usa o servico de voz padrao.
 *
 * O Chrome encerra a escuta sozinho e o que se fala no reinicio se perde. Aqui, no Android 13 ou mais novo,
 * usamos a sessao segmentada (EXTRA_SEGMENTED_SESSION): o microfone fica aberto entre as pausas e cada frase
 * chega como um segmento. Nos mais antigos, ou se a sessao encerrar, religamos na hora.
 *
 * Eventos para o JS:
 *   "estado"    { pronto: boolean }       false enquanto liga, true quando de fato voltou a ouvir
 *   "resultado" { texto: string }         texto da escuta inteira (frases ja finalizadas + a parcial)
 *   "fim"       { }                       a escuta parou de vez: nao vem mais texto
 *   "erro"      { codigo: string }        so erros que param a escuta (permissao, rede, microfone)
 */
@CapacitorPlugin(
    name = "DitadoVoz",
    permissions = { @Permission(strings = { Manifest.permission.RECORD_AUDIO }, alias = "microfone") }
)
public class DitadoVozPlugin extends Plugin {

    private SpeechRecognizer reconhecedor;
    private boolean ativo = false;
    private boolean local = false;
    private boolean localFalhou = false;
    private String idioma = "pt-BR";
    // o que ja foi dito nesta escuta (sobrevive aos reinicios do reconhecedor)
    private final DitadoTexto dito = new DitadoTexto();
    private int falhasSeguidas = 0;

    @PluginMethod
    public void disponivel(PluginCall call) {
        JSObject r = new JSObject();
        r.put("disponivel", SpeechRecognizer.isRecognitionAvailable(getContext()));
        r.put("segmentada", Build.VERSION.SDK_INT >= 33);
        r.put("android", Build.VERSION.SDK_INT);
        call.resolve(r);
    }

    @PluginMethod
    public void iniciar(PluginCall call) {
        if (getPermissionState("microfone") != com.getcapacitor.PermissionState.GRANTED) {
            requestPermissionForAlias("microfone", call, "aoPedirPermissao");
            return;
        }
        comecar(call);
    }

    @PermissionCallback
    private void aoPedirPermissao(PluginCall call) {
        if (getPermissionState("microfone") == com.getcapacitor.PermissionState.GRANTED) {
            comecar(call);
        } else {
            call.reject("permissao");
        }
    }

    private void comecar(PluginCall call) {
        if (!SpeechRecognizer.isRecognitionAvailable(getContext())) {
            call.reject("indisponivel");
            return;
        }
        localFalhou = false;
        String lang = call.getString("idioma");
        if (lang != null && !lang.isEmpty()) idioma = lang;
        getActivity().runOnUiThread(() -> {
            try {
                destruir();
                dito.limpar();
                falhasSeguidas = 0;
                ativo = true;
                criar();
                escutar();
                call.resolve();
            } catch (Exception e) {
                ativo = false;
                call.reject("falha: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void parar(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            ativo = false;
            if (reconhecedor != null) {
                try { reconhecedor.stopListening(); } catch (Exception e) { avisarFim(); }
            } else {
                avisarFim();
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void encerrar(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            ativo = false;
            destruir();
            call.resolve();
        });
    }

    @Override
    protected void handleOnDestroy() {
        ativo = false;
        destruir();
    }

    // ---- interno (sempre na thread principal) ----

    private void destruir() {
        if (reconhecedor != null) {
            try { reconhecedor.cancel(); } catch (Exception e) { /* ja parado */ }
            try { reconhecedor.destroy(); } catch (Exception e) { /* ja destruido */ }
            reconhecedor = null;
        }
    }

    private void criar() {
        local = false;
        if (Build.VERSION.SDK_INT >= 31 && !localFalhou && SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext())) {
            local = true;
            reconhecedor = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
        } else {
            reconhecedor = SpeechRecognizer.createSpeechRecognizer(getContext());
        }
        reconhecedor.setRecognitionListener(new Ouvinte());
    }

    // O aparelho nao tem o portugues baixado: passa para o servico padrao, sem a pessoa perceber.
    private void trocarParaPadrao() {
        localFalhou = true;
        destruir();
        if (!ativo) return;
        getActivity().getWindow().getDecorView().postDelayed(() -> {
            if (!ativo) return;
            try { criar(); escutar(); } catch (Exception e) { falhar("falha"); }
        }, 120);
    }

    private boolean temInternet() {
        ConnectivityManager cm = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
        NetworkCapabilities n = cm == null ? null : cm.getNetworkCapabilities(cm.getActiveNetwork());
        return n != null && n.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
    }

    private void escutar() {
        if (reconhecedor == null) return;
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, idioma);
        i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
        // pausas longas nao encerram a escuta (quem fala pensa no que vai dizer)
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 6000L);
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 6000L);
        if (!local && !temInternet()) i.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
        if (Build.VERSION.SDK_INT >= 33) {
            i.putExtra(RecognizerIntent.EXTRA_SEGMENTED_SESSION, true);
        }
        dito.novaSessao();
        estado(false);
        reconhecedor.startListening(i);
    }

    private void religar() {
        if (!ativo) return;
        // pequeno respiro: religar no mesmo instante da erro ERROR_RECOGNIZER_BUSY em alguns aparelhos
        getActivity().getWindow().getDecorView().postDelayed(() -> {
            if (ativo) {
                try { escutar(); } catch (Exception e) { falhar("falha"); }
            }
        }, 60);
    }

    private void falhar(String codigo) {
        ativo = false;
        JSObject r = new JSObject();
        r.put("codigo", codigo);
        notifyListeners("erro", r);
        estado(false);
    }

    private void estado(boolean pronto) {
        JSObject r = new JSObject();
        r.put("pronto", pronto);
        notifyListeners("estado", r);
    }

    // texto vazio nunca vai para a tela: apagaria o que a pessoa ja viu
    private void emitir() {
        String texto = dito.texto();
        if (texto.isEmpty()) return;
        JSObject r = new JSObject();
        r.put("texto", texto);
        notifyListeners("resultado", r);
    }

    private void avisarFim() {
        notifyListeners("fim", new JSObject());
    }

    // uma sessao acabou: continua ouvindo ou, se ela ja tocou para terminar, avisa que o texto esta completo
    private void acabouSessao() {
        emitir();
        if (ativo) religar(); else avisarFim();
    }

    private static String primeiro(Bundle b, String chave) {
        ArrayList<String> l = b == null ? null : b.getStringArrayList(chave);
        return (l == null || l.isEmpty()) ? "" : l.get(0);
    }

    private class Ouvinte implements RecognitionListener {
        @Override public void onReadyForSpeech(Bundle params) { falhasSeguidas = 0; estado(true); }
        @Override public void onBeginningOfSpeech() { }
        @Override public void onRmsChanged(float rmsdB) { }
        @Override public void onBufferReceived(byte[] buffer) { }
        @Override public void onEndOfSpeech() { }
        @Override public void onEvent(int eventType, Bundle params) { }

        @Override
        public void onPartialResults(Bundle partialResults) {
            dito.parcial(primeiro(partialResults, SpeechRecognizer.RESULTS_RECOGNITION));
            emitir();
        }

        // Android 13+: cada frase finalizada chega aqui e a sessao segue aberta
        @Override
        public void onSegmentResults(Bundle segmentResults) {
            dito.segmento(primeiro(segmentResults, SpeechRecognizer.RESULTS_RECOGNITION));
            emitir();
        }

        @Override
        public void onEndOfSegmentedSession() {
            dito.fim();
            acabouSessao();
        }

        // o final vem aqui quando nao ha sessao segmentada. Ha aparelho com Android 13+ que aceita o pedido
        // de segmentar e mesmo assim responde por aqui.
        @Override
        public void onResults(Bundle results) {
            dito.resultado(primeiro(results, SpeechRecognizer.RESULTS_RECOGNITION));
            acabouSessao();
        }

        @Override
        public void onError(int erro) {
            dito.fim();
            // ela ja tocou para terminar: o erro so diz que acabou
            if (!ativo) {
                acabouSessao();
                return;
            }
            // 12 e 13: idioma nao aceito ou nao baixado
            boolean semIdioma = erro == 12 || erro == 13;
            if (local && (semIdioma || erro == SpeechRecognizer.ERROR_SERVER || erro == 11 || erro == 10)) {
                trocarParaPadrao();
                return;
            }
            if (semIdioma) {
                falhar("idioma");
                return;
            }
            switch (erro) {
                case SpeechRecognizer.ERROR_NO_MATCH:
                case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                case SpeechRecognizer.ERROR_CLIENT:
                    // silencio ou escuta cancelada: normal, so religa
                    religar();
                    break;
                case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:
                    if (++falhasSeguidas < 5) religar(); else falhar("ocupado");
                    break;
                case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                    falhar("permissao");
                    break;
                case SpeechRecognizer.ERROR_NETWORK:
                case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                    falhar("rede");
                    break;
                case SpeechRecognizer.ERROR_AUDIO:
                    falhar("microfone");
                    break;
                default:
                    if (++falhasSeguidas < 5) religar(); else falhar("falha");
            }
        }
    }
}
