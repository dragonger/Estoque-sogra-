package br.com.meuestoque.app;

import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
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
            getActivity().startActivity(Intent.createChooser(i, "Guardar backup em"));
            call.resolve();
        } catch (Exception e) {
            call.reject("compartilhar");
        }
    }
}
