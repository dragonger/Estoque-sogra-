package br.com.meuestoque.app;

import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.media.Image;
import android.os.Bundle;
import android.util.Size;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.annotation.OptIn;
import androidx.appcompat.app.AppCompatActivity;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.ExperimentalGetImage;
import androidx.camera.core.ImageAnalysis;
import androidx.camera.core.ImageProxy;
import androidx.camera.core.resolutionselector.ResolutionSelector;
import androidx.camera.core.resolutionselector.ResolutionStrategy;
import androidx.camera.view.CameraController;
import androidx.camera.view.LifecycleCameraController;
import androidx.camera.view.PreviewView;
import androidx.core.content.ContextCompat;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.google.mlkit.vision.barcode.BarcodeScanner;
import com.google.mlkit.vision.barcode.BarcodeScanning;
import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.common.InputImage;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Leitor de codigo de barras. O modelo de leitura vai dentro do APK, entao funciona sem internet.
 * Toque foca e o gesto de pinca aproxima, para etiqueta pequena de joia.
 */
public class LeitorActivity extends AppCompatActivity {

    private final ExecutorService fila = Executors.newSingleThreadExecutor();
    private BarcodeScanner leitor;
    private LifecycleCameraController camera;
    private String ultimo = null;
    private boolean luz = false;
    private boolean terminou = false;

    @Override
    protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        leitor = BarcodeScanning.getClient();

        FrameLayout raiz = new FrameLayout(this);
        raiz.setBackgroundColor(Color.BLACK);
        PreviewView previa = new PreviewView(this);
        raiz.addView(previa, new FrameLayout.LayoutParams(-1, -1));

        View mira = new View(this);
        GradientDrawable borda = new GradientDrawable();
        borda.setStroke(dp(3), Color.WHITE);
        borda.setCornerRadius(dp(16));
        mira.setBackground(borda);
        FrameLayout.LayoutParams lm = new FrameLayout.LayoutParams(-1, dp(190), Gravity.CENTER);
        lm.setMargins(dp(28), 0, dp(28), 0);
        raiz.addView(mira, lm);

        LinearLayout baixo = new LinearLayout(this);
        baixo.setOrientation(LinearLayout.VERTICAL);
        baixo.setBackgroundColor(0xB3000000);
        baixo.setPadding(dp(20), dp(16), dp(20), dp(20));
        TextView dica = new TextView(this);
        dica.setText("Aponte para o código de barras.\nEtiqueta pequena? Aproxime com dois dedos.");
        dica.setTextColor(Color.WHITE);
        dica.setTextSize(18);
        dica.setGravity(Gravity.CENTER);
        baixo.addView(dica);
        LinearLayout botoes = new LinearLayout(this);
        botoes.setPadding(0, dp(14), 0, 0);
        Button bLuz = new Button(this);
        bLuz.setText("Ligar luz");
        bLuz.setTextSize(18);
        bLuz.setMinHeight(dp(56));
        Button bFechar = new Button(this);
        bFechar.setText("Cancelar");
        bFechar.setTextSize(18);
        bFechar.setMinHeight(dp(56));
        botoes.addView(bLuz, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        botoes.addView(bFechar, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        baixo.addView(botoes);
        raiz.addView(baixo, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));
        setContentView(raiz);

        // Android 15 desenha por baixo da barra de navegacao: afasta os botoes dela
        ViewCompat.setOnApplyWindowInsetsListener(baixo, (v, insets) -> {
            int b = insets.getInsets(WindowInsetsCompat.Type.systemBars()).bottom;
            v.setPadding(dp(20), dp(16), dp(20), dp(20) + b);
            return insets;
        });

        bFechar.setOnClickListener(v -> finish());
        bLuz.setOnClickListener(v -> {
            luz = !luz;
            camera.enableTorch(luz);
            bLuz.setText(luz ? "Apagar luz" : "Ligar luz");
        });

        try {
            camera = new LifecycleCameraController(this);
            camera.setCameraSelector(CameraSelector.DEFAULT_BACK_CAMERA);
            camera.setEnabledUseCases(CameraController.IMAGE_ANALYSIS);
            camera.setImageAnalysisBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST);
            camera.setImageAnalysisResolutionSelector(new ResolutionSelector.Builder()
                .setResolutionStrategy(new ResolutionStrategy(new Size(1920, 1080),
                    ResolutionStrategy.FALLBACK_RULE_CLOSEST_LOWER_THEN_HIGHER)).build());
            camera.setImageAnalysisAnalyzer(fila, this::analisar);
            camera.bindToLifecycle(this);
            previa.setController(camera);
            camera.getInitializationFuture().addListener(() -> {
                try {
                    camera.getInitializationFuture().get();
                    bLuz.setVisibility(camera.getCameraInfo() != null && camera.getCameraInfo().hasFlashUnit() ? View.VISIBLE : View.GONE);
                } catch (Exception e) {
                    falhar();
                }
            }, ContextCompat.getMainExecutor(this));
        } catch (Exception e) {
            falhar();
        }
    }

    @OptIn(markerClass = ExperimentalGetImage.class)
    private void analisar(ImageProxy quadro) {
        Image img = quadro.getImage();
        if (img == null || terminou) {
            quadro.close();
            return;
        }
        leitor.process(InputImage.fromMediaImage(img, quadro.getImageInfo().getRotationDegrees()))
            .addOnSuccessListener(this::receber)
            .addOnCompleteListener(t -> quadro.close());
    }

    // So aceita um codigo lido igual em duas imagens seguidas: evita numero trocado em etiqueta ruim.
    private void receber(List<Barcode> achados) {
        if (terminou || achados.isEmpty()) return;
        String codigo = null;
        for (Barcode b : achados) {
            String v = b.getRawValue();
            if (v == null || v.trim().isEmpty()) continue;
            if (v.equals(ultimo)) { codigo = v; break; }
            if (codigo == null) codigo = v;
        }
        if (codigo == null) return;
        if (!codigo.equals(ultimo)) {
            ultimo = codigo;
            return;
        }
        terminou = true;
        getWindow().getDecorView().performHapticFeedback(HapticFeedbackConstants.LONG_PRESS);
        setResult(RESULT_OK, new Intent().putExtra("codigo", codigo));
        finish();
    }

    private void falhar() {
        if (terminou) return;
        terminou = true;
        setResult(RESULT_CANCELED, new Intent().putExtra("erro", "camera"));
        finish();
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    // O leitor cobre a tela principal: o app continua na frente.
    @Override
    protected void onStart() {
        super.onStart();
        PedidosServico.apareceu();
    }

    @Override
    protected void onStop() {
        super.onStop();
        PedidosServico.sumiu();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        fila.shutdown();
        leitor.close();
    }
}
