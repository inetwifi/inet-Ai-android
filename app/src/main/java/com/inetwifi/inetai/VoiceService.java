package com.inetwifi.inetai;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import java.util.ArrayList;
import java.util.Locale;

public class VoiceService extends Service implements TextToSpeech.OnInitListener {
    private static final String CHANNEL = "inet_ai_voice";
    private SpeechRecognizer recognizer;
    private TextToSpeech tts;
    private boolean ready = false;
    private boolean speaking = false;
    private boolean stopped = false;

    @Override public void onCreate() {
        super.onCreate();
        createChannel();
        Intent open = new Intent(this, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(this, CHANNEL)
            .setContentTitle("INET AI is active")
            .setContentText("Microphone listening is on. Tap Pause in the app to stop.")
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentIntent(pi).setOngoing(true).build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(7, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
        else startForeground(7, n);
        tts = new TextToSpeech(this, this);
        if (SpeechRecognizer.isRecognitionAvailable(this)) {
            recognizer = SpeechRecognizer.createSpeechRecognizer(this);
            recognizer.setRecognitionListener(listener);
            listen();
        } else say("Hindi available ang speech recognition sa device na ito.");
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL, "INET AI voice assistant", NotificationManager.IMPORTANCE_LOW);
            getSystemService(NotificationManager.class).createNotificationChannel(channel);
        }
    }

    @Override public void onInit(int status) {
        if (status == TextToSpeech.SUCCESS) {
            tts.setLanguage(new Locale("fil", "PH"));
            ready = true;
        }
    }

    private void listen() {
        if (stopped || recognizer == null || speaking) return;
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "fil-PH");
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "fil-PH");
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        try { recognizer.startListening(intent); } catch (Exception ignored) { restart(); }
    }

    private final RecognitionListener listener = new RecognitionListener() {
        @Override public void onReadyForSpeech(android.os.Bundle params) {}
        @Override public void onBeginningOfSpeech() {}
        @Override public void onRmsChanged(float rmsdB) {}
        @Override public void onBufferReceived(byte[] buffer) {}
        @Override public void onEndOfSpeech() {}
        @Override public void onError(int error) { restart(); }
        @Override public void onResults(android.os.Bundle results) {
            ArrayList<String> matches = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            if (matches != null && !matches.isEmpty()) handle(matches.get(0));
            else restart();
        }
        @Override public void onPartialResults(android.os.Bundle partialResults) {}
        @Override public void onEvent(int eventType, android.os.Bundle params) {}
    };

    private void handle(String raw) {
        String q = raw == null ? "" : raw.trim();
        String s = q.toLowerCase(Locale.ROOT);
        if (s.isEmpty()) { restart(); return; }
        if (s.matches(".*\\b(kumusta|kamusta|hello|hi|maayong buntag|maayong hapon|maayong gabii)\\b.*")) {
            say("Kumusta! Ako ang INET AI. Ano ang maitutulong ko?");
        } else if (s.contains("oras") || s.equals("time")) {
            say("Ang oras ngayon ay " + java.text.DateFormat.getTimeInstance(java.text.DateFormat.SHORT).format(new java.util.Date()));
        } else if (s.contains("petsa") || s.equals("date")) {
            say("Ngayon ay " + java.text.DateFormat.getDateInstance(java.text.DateFormat.FULL, new Locale("fil", "PH")).format(new java.util.Date()));
        } else if (s.contains("buksan") || s.startsWith("open ")) {
            launchApp(s);
        } else if (s.startsWith("hanapin sa google ") || s.startsWith("search google ") || s.startsWith("google ")) {
            String query = q.replaceFirst("(?i)^(hanapin sa google|search google|google)\\s+", "");
            say("Hinahanap ko sa Google ang " + query);
            Intent web = new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com/search?q=" + Uri.encode(query)));
            web.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(web);
        } else if (s.matches(".*\\d+.*(plus|dagdag|minus|times|multiply|multiplied by).*\\d+.*")) {
            say("Nakuha ko ang utos mo, pero gamitin muna ang calculator sa app para sa math.");
        } else {
            say("Narinig ko: " + q + ". Hindi pa suportado ang utos na iyan sa libreng local version.");
        }
    }

    private void launchApp(String command) {
        String pkg = null;
        if (command.contains("youtube")) pkg = "com.google.android.youtube";
        else if (command.contains("facebook")) pkg = "com.facebook.katana";
        else if (command.contains("messenger")) pkg = "com.facebook.orca";
        else if (command.contains("chrome")) pkg = "com.android.chrome";
        else if (command.contains("settings")) pkg = "com.android.settings";
        if (pkg == null) { say("Sabihin ang pangalan ng app na bubuksan."); return; }
        Intent launch = getPackageManager().getLaunchIntentForPackage(pkg);
        if (launch == null) { say("Hindi ko makita ang app na iyon sa cellphone."); return; }
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        say("Binubuksan ko na.");
        new android.os.Handler(getMainLooper()).postDelayed(() -> {
            try { startActivity(launch); } catch (Exception ignored) {}
        }, 700);
    }

    private void say(String text) {
        if (tts == null || !ready) { restart(); return; }
        speaking = true;
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "inet_ai_reply");
        new android.os.Handler(getMainLooper()).postDelayed(() -> {
            speaking = false;
            restart();
        }, Math.max(1800, text.length() * 75L));
    }

    private void restart() {
        if (stopped) return;
        new android.os.Handler(getMainLooper()).postDelayed(this::listen, 900);
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) { return START_STICKY; }
    @Override public void onDestroy() {
        stopped = true;
        if (recognizer != null) { recognizer.destroy(); recognizer = null; }
        if (tts != null) { tts.stop(); tts.shutdown(); }
        super.onDestroy();
    }
    @Override public IBinder onBind(Intent intent) { return null; }
}
