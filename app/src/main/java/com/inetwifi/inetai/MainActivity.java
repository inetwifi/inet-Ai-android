package com.inetwifi.inetai;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;

public class MainActivity extends Activity {
    private TextView status;
    private EditText backendInput, tokenInput;
    private CheckBox remember;
    private static final int REQUEST_AUDIO = 21;
    private static final String DEFAULT_SERVER = "https://inet-ai-multibrain.onrender.com";

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(0xFF071B2C);
        getWindow().setNavigationBarColor(0xFF071B2C);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(24, 28, 24, 24);
        root.setBackgroundColor(0xFF071B2C);

        TextView title = new TextView(this);
        title.setText("INET AI");
        title.setTextColor(0xFF35D9C5);
        title.setTextSize(34);
        title.setGravity(Gravity.CENTER);
        root.addView(title);

        TextView subtitle = new TextView(this);
        subtitle.setText("Filipino • Bisaya • English\nAutomatic Multi-Brain Voice Assistant");
        subtitle.setTextColor(0xFFFFFFFF);
        subtitle.setTextSize(17);
        subtitle.setGravity(Gravity.CENTER);
        subtitle.setPadding(0, 8, 0, 16);
        root.addView(subtitle);

        status = new TextView(this);
        status.setText("Server not tested yet. I-save at i-test ang connection.");
        status.setTextColor(0xFFFFD180);
        status.setTextSize(14);
        status.setPadding(0, 12, 0, 12);
        root.addView(status);

        Button start = new Button(this);
        start.setText("START LISTENING");
        start.setOnClickListener(v -> requestAndStart());
        root.addView(start);

        Button stop = new Button(this);
        stop.setText("PAUSE MICROPHONE");
        stop.setOnClickListener(v -> {
            stopService(new Intent(this, VoiceService.class));
            status.setText("Microphone naka-pause.");
        });
        root.addView(stop);

        TextView backendLabel = new TextView(this);
        backendLabel.setText("\nAI BRAIN SERVER (HTTPS URL)");
        backendLabel.setTextColor(0xFFB8D0DE);
        backendLabel.setTextSize(14);
        root.addView(backendLabel);

        backendInput = new EditText(this);
        backendInput.setSingleLine(true);
        backendInput.setTextSize(14);
        backendInput.setHint("https://your-inet-ai-server.onrender.com");
        backendInput.setTextColor(0xFFFFFFFF);
        backendInput.setHintTextColor(0xFF7894A5);
        String savedUrl = getPreferences(MODE_PRIVATE).getString("backend_url", "");
        backendInput.setText(savedUrl.isEmpty() ? DEFAULT_SERVER : savedUrl);
        root.addView(backendInput);

        tokenInput = new EditText(this);
        tokenInput.setSingleLine(true);
        tokenInput.setTextSize(14);
        tokenInput.setHint("Private access token (Render INET_AI_ACCESS_TOKEN)");
        tokenInput.setInputType(0x00000081);
        tokenInput.setTextColor(0xFFFFFFFF);
        tokenInput.setHintTextColor(0xFF7894A5);
        tokenInput.setText(getPreferences(MODE_PRIVATE).getString("backend_token", ""));
        root.addView(tokenInput);

        remember = new CheckBox(this);
        remember.setText("Save AI answers to learning memory (optional)");
        remember.setTextColor(0xFFB8D0DE);
        remember.setChecked(getPreferences(MODE_PRIVATE).getBoolean("save_knowledge", false));
        root.addView(remember);

        Button save = new Button(this);
        save.setText("SAVE SERVER SETTINGS");
        save.setOnClickListener(v -> saveSettings());
        root.addView(save);

        Button test = new Button(this);
        test.setText("TEST SERVER CONNECTION");
        test.setOnClickListener(v -> {
            saveSettings();
            testServer();
        });
        root.addView(test);

        Button brainManager = new Button(this);
        brainManager.setText("OPEN AI BRAIN MANAGER");
        brainManager.setOnClickListener(v -> startActivity(new Intent(this, BrainManagerActivity.class)));
        root.addView(brainManager);

        TextView help = new TextView(this);
        help.setText("\nServer URL is pre-filled. Ilagay ang parehong private access token na nasa Render. Kailangan din ng kahit isang AI provider API key sa Render environment bago makasagot ang AI.\n\nIkaw ang mag-start at puwedeng mag-pause anumang oras.");
        help.setTextColor(0xFFB8D0DE);
        help.setTextSize(13);
        help.setPadding(0, 12, 0, 0);
        root.addView(help);
        setContentView(root);
    }

    private void saveSettings() {
        String url = backendInput.getText().toString().trim().replaceAll("/+$", "");
        if (!url.isEmpty() && !url.startsWith("https://")) {
            status.setText("Security: HTTPS URL lang ang puwedeng gamitin.");
            return;
        }
        getPreferences(MODE_PRIVATE).edit()
            .putString("backend_url", url)
            .putString("backend_token", tokenInput.getText().toString().trim())
            .putBoolean("save_knowledge", remember.isChecked())
            .apply();
        status.setText("Server settings saved. Puwede nang i-test ang connection.");
    }

    private void testServer() {
        String base = backendInput.getText().toString().trim().replaceAll("/+$", "");
        if (base.isEmpty() || !base.startsWith("https://")) {
            status.setText("Maglagay ng valid HTTPS server URL.");
            return;
        }
        status.setText("Kinokontak ang INET AI server...");
        new Thread(() -> {
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL(base + "/health").openConnection();
                c.setRequestMethod("GET");
                c.setConnectTimeout(15000);
                c.setReadTimeout(20000);
                int code = c.getResponseCode();
                BufferedReader reader = new BufferedReader(new InputStreamReader(
                    code >= 200 && code < 300 ? c.getInputStream() : c.getErrorStream(), "UTF-8"));
                StringBuilder raw = new StringBuilder();
                String line;
                while ((line = reader.readLine()) != null) raw.append(line);
                reader.close();
                JSONObject data = new JSONObject(raw.toString());
                boolean ok = code == 200 && data.optBoolean("ok", false);
                int count = data.optJSONArray("configuredProviders") == null ? 0 : data.optJSONArray("configuredProviders").length();
                String message = ok
                    ? "SERVER CONNECTED ✓  |  " + data.optString("service", "INET AI") + "  |  " + count + " built-in AI provider(s) configured."
                    : "Server responded, pero hindi pumasa ang health check (HTTP " + code + ").";
                runOnUiThread(() -> status.setText(message));
            } catch (Exception e) {
                runOnUiThread(() -> status.setText("SERVER CONNECTION FAILED: " + e.getMessage()));
            } finally {
                if (c != null) c.disconnect();
            }
        }).start();
    }

    private void requestAndStart() {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQUEST_AUDIO);
            return;
        }
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQUEST_AUDIO + 1);
            return;
        }
        startVoiceService();
    }

    private void startVoiceService() {
        Intent intent = new Intent(this, VoiceService.class);
        if (Build.VERSION.SDK_INT >= 26) startForegroundService(intent); else startService(intent);
        status.setText("INET AI listening. Sabihin ang tanong pagkatapos ng beep o voice prompt.");
    }

    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == REQUEST_AUDIO || requestCode == REQUEST_AUDIO + 1) {
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                if (Build.VERSION.SDK_INT < 33 || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) startVoiceService();
                else status.setText("Payagan ang notifications para makita ang microphone status.");
            } else status.setText("Kailangan ang microphone permission para gumana ang voice assistant.");
        }
    }
}
