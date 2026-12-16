package com.inetwifi.inetai;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

public class MainActivity extends Activity {
    private TextView status;
    private static final int REQUEST_AUDIO = 21;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(0xFF071B2C);
        getWindow().setNavigationBarColor(0xFF071B2C);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(24, 32, 24, 24);
        root.setBackgroundColor(0xFF071B2C);

        TextView title = new TextView(this);
        title.setText("INET AI");
        title.setTextColor(0xFF35D9C5);
        title.setTextSize(36);
        title.setGravity(Gravity.CENTER);
        root.addView(title);

        TextView subtitle = new TextView(this);
        subtitle.setText("Filipino • Bisaya • English\nYour voice shortcut to ChatGPT");
        subtitle.setTextColor(0xFFFFFFFF);
        subtitle.setTextSize(18);
        subtitle.setGravity(Gravity.CENTER);
        subtitle.setPadding(0, 12, 0, 28);
        root.addView(subtitle);

        status = new TextView(this);
        status.setText("Handa na. Pindutin ang OPEN CHATGPT o START LISTENING.");
        status.setTextColor(0xFFB8D0DE);
        status.setTextSize(15);
        status.setPadding(0, 12, 0, 20);
        root.addView(status);

        Button chatgpt = new Button(this);
        chatgpt.setText("OPEN CHATGPT");
        chatgpt.setOnClickListener(v -> openChatGPT());
        root.addView(chatgpt);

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

        TextView note = new TextView(this);
        note.setText("\nINET AI is a voice launcher. ChatGPT handles the conversations in the official ChatGPT app. Sign in to your ChatGPT account there.");
        note.setTextColor(0xFFB8D0DE);
        note.setTextSize(14);
        note.setPadding(0, 24, 0, 0);
        root.addView(note);

        setContentView(root);
    }

    private void openChatGPT() {
        try {
            Intent app = getPackageManager().getLaunchIntentForPackage("com.openai.chatgpt");
            if (app != null) {
                app.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(app);
                status.setText("Binubuksan ang ChatGPT app.");
            } else {
                Intent web = new Intent(Intent.ACTION_VIEW, Uri.parse("https://chatgpt.com/"));
                startActivity(web);
                status.setText("Binubuksan ang ChatGPT website.");
            }
        } catch (Exception e) {
            status.setText("Hindi mabuksan ang ChatGPT. I-install o i-update ang official ChatGPT app.");
        }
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
        status.setText("INET AI listening. Sabihin ang 'Open ChatGPT' para buksan ang ChatGPT.");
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