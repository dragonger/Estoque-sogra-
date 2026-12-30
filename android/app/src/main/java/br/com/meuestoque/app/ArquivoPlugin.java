package br.com.meuestoque.app;

import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Grava o backup em partes (com fotos ele e grande) e abre o "compartilhar" do Android: Drive, WhatsApp, e-mail... */
@CapacitorPlugin(name = "Arquivo")
public class ArquivoPlugin extends Plugin {

    private File arquivo(PluginCall call) {
        String nome = call.getString("nome", "backup.json").replaceAll("[^A-Za-z0-9._-]", "_");
        File pasta = new File(getContext().getCacheDir(), "backup");
        pasta.mkdirs();
        return new File(pasta, nome);
    }

    @PluginMethod
    public void escrever(PluginCall call) {
        boolean novo = Boolean.TRUE.equals(call.getBoolean("novo", false));
        File f = arquivo(call);
        if (novo) {
            File[] velhos = f.getParentFile().listFiles();
            if (velhos != null) for (File v : velhos) v.delete();
        }
        try (OutputStream o = new FileOutputStream(f, !novo)) {
            o.write(call.getString("texto", "").getBytes(StandardCharsets.UTF_8));
            call.resolve();
        } catch (Exception e) {
            call.reject("gravar");
        }
    }

    @PluginMethod
    public void compartilhar(PluginCall call) {
        try {
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", arquivo(call));
            Intent i = new Intent(Intent.ACTION_SEND).setType("application/json")
                .putExtra(Intent.EXTRA_STREAM, uri)
                .putExtra(Intent.EXTRA_SUBJECT, "Backup do Meu Estoque")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(ClipData.newRawUri("", uri));
            // so responde quando ela volta: a pergunta "foi mesmo?" nao pode aparecer atras da lista
            startActivityForResult(call, Intent.createChooser(i, "Guardar backup em"), "voltou");
        } catch (Exception e) {
            call.reject("compartilhar");
        }
    }

    // o resultado nao diz se ela mandou: quem responde e ela, na tela
    @ActivityCallback
    private void voltou(PluginCall call, ActivityResult result) {
        if (call != null) call.resolve();
    }

    /** Foto pronta para a cliente. Pasta propria, para nao mexer no backup. */
    @PluginMethod
    public void compartilharImagem(PluginCall call) {
        try {
            String nome = call.getString("nome", "produto.jpg").replaceAll("[^A-Za-z0-9._-]", "_");
            byte[] bytes = Base64.decode(call.getString("base64", ""), Base64.DEFAULT);
            if (bytes.length == 0) {
                call.reject("imagem");
                return;
            }
            File pasta = new File(getContext().getCacheDir(), "imagens");
            pasta.mkdirs();
            // so as antigas: o WhatsApp pode ainda estar lendo a anterior
            long limite = System.currentTimeMillis() - 60 * 60 * 1000L;
            File[] velhas = pasta.listFiles();
            if (velhas != null) for (File v : velhas) if (v.lastModified() < limite) v.delete();
            File f = new File(pasta, nome);
            try (OutputStream o = new FileOutputStream(f)) {
                o.write(bytes);
            }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
            Intent i = new Intent(Intent.ACTION_SEND).setType("image/jpeg")
                .putExtra(Intent.EXTRA_STREAM, uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            String texto = call.getString("texto", "");
            if (texto != null && !texto.trim().isEmpty()) i.putExtra(Intent.EXTRA_TEXT, texto);
            i.setClipData(ClipData.newRawUri("", uri));
            getActivity().startActivity(Intent.createChooser(i, "Mandar para cliente"));
            call.resolve();
        } catch (Exception e) {
            call.reject("imagem");
        }
    }
}
