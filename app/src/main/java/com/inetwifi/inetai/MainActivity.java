package com.inetwifi.inetai;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

public class MainActivity extends Activity {
    private TextView status;
    private EditText serverInput, tokenInput;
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
        title.setTextSize(36);
        title.setGravity(Gravity.CENTER);
        root.addView(title);

        TextView subtitle = new TextView(this);
        subtitle.setText("Filipino • Bisaya • English\nYour personal voice assistant");
        subtitle.setTextColor(0xFFFFFFFF);
        subtitle.setTextSize(18);
        subtitle.setGravity(Gravity.CENTER);
        subtitle.setPadding(0, 10, 0, 22);
        root.addView(subtitle);

        status = new TextView(this);
        status.setText("Handa na. I-set ang secure server access, pagkatapos START LISTENING.");
        status.setTextColor(0xFFB8D0DE);
        status.setTextSize(14);
        status.setPadding(0, 10, 0, 16);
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

        TextView serverLabel = new TextView(this);
        serverLabel.setText("\nPRIVATE AI SERVER (HTTPS)");
        serverLabel.setTextColor(0xFFB8D0DE);
        root.addView(serverLabel);

        serverInput = new EditText(this);
        serverInput.setSingleLine(true);
        serverInput.setTextColor(0xFFFFFFFF);
        serverInput.setHintTextColor(0xFF7894A5);
        serverInput.setHint("https://your-server.example.com");
        String saved = getPreferences(MODE_PRIVATE).getString("backend_url", DEFAULT_SERVER);
        serverInput.setText(saved);
        root.addView(serverInput);

        tokenInput = new EditText(this);
        tokenInput.setSingleLine(true);
        tokenInput.setTextColor(0xFFFFFFFF);
        tokenInput.setHintTextColor(0xFF7894A5);
        tokenInput.setHint("Private access token from server settings");
        tokenInput.setInputType(0x00000081);
        tokenInput.setText(getPreferences(MODE_PRIVATE).getString("backend_token", ""));
        root.addView(tokenInput);

        Button save = new Button(this);
        save.setText("SAVE SECURE SERVER SETTINGS");
        save.setOnClickListener(v -> saveSettings());
        root.addView(save);

        TextView note = new TextView(this);
        note.setText("\nChatGPT works privately as INET AI's hidden brain through the secure server. Your question is sent to the server and INET AI reads the answer aloud. The OpenAI API key stays on the server, never in this APK.");
        note.setTextColor(0xFFB8D0DE);
        note.setTextSize(13);
        note.setPadding(0, 18, 0, 0);
        root.addView(note);
        setContentView(root);
    }

    private void saveSettings() {
        String url = serverInput.getText().toString().trim().replaceAll("/+$", "");
        String token = tokenInput.getText().toString().trim();
        if (!url.startsWith("https://")) {
            status.setText("Security: HTTPS server URL lang ang puwedeng gamitin.");
            return;
        }
        if (token.isEmpty()) {
            status.setText("Ilagay ang private access token na kapareho ng nasa server.");
            return;
        }
        getPreferences(MODE_PRIVATE).edit()
            .putString("backend_url", url)
            .putString("backend_token", token)
            .apply();
        status.setText("Secure server settings saved. Puwede nang magtanong kay INET AI.");
    }

    private void requestAndStart() {
        String token = tokenInput.getText().toString().trim();
        if (token.isEmpty()) {
            status.setText("Ilagay muna ang private server access token at pindutin ang SAVE.");
            return;
        }
        saveSettings();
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
        status.setText("INET AI listening. Magtanong ka sa Filipino, Bisaya o English.");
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