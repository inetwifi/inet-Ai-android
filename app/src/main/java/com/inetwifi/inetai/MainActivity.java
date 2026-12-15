package com.inetwifi.inetai;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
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
        root.setPadding(32, 48, 32, 32);
        root.setBackgroundColor(0xFF071B2C);

        TextView title = new TextView(this);
        title.setText("INET AI");
        title.setTextColor(0xFF35D9C5);
        title.setTextSize(32);
        title.setGravity(17);
        root.addView(title);

        TextView subtitle = new TextView(this);
        subtitle.setText("Filipino • Bisaya • English\nHands-free voice assistant");
        subtitle.setTextColor(0xFFFFFFFF);
        subtitle.setTextSize(17);
        subtitle.setGravity(17);
        root.addView(subtitle);

        status = new TextView(this);
        status.setText("Pindutin ang Start Listening at payagan ang microphone.");
        status.setTextColor(0xFFFFFFFF);
        status.setTextSize(16);
        status.setPadding(0, 40, 0, 24);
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

        TextView help = new TextView(this);
        help.setText("\nSubukan: “Kumusta”, “Anong oras?”, “Buksan ang YouTube”, “Hanapin sa Google ang panahon sa Cebu”.\n\nMay permanenteng notification habang nakikinig. Hindi ito palihim na nakikinig. Para sa safety, ikaw ang mag-start at puwedeng mag-pause anumang oras.");
        help.setTextColor(0xFFB8D0DE);
        help.setTextSize(14);
        root.addView(help);
        setContentView(root);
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
        status.setText("Sinimulan ang INET AI. Tingnan ang notification para sa listening status.");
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
