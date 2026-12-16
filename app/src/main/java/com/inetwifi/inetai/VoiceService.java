package com.inetwifi.inetai;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.content.pm.ApplicationInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Locale;

public class VoiceService extends Service implements TextToSpeech.OnInitListener {
    private static final String CHANNEL = "inet_ai_voice";
    private static final String UTTERANCE_ID = "inet_ai_reply";
    private static final String[] RECOGNITION_LANGUAGES = {"fil-PH", "ceb-PH", "en-PH", "en-US"};
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private SpeechRecognizer recognizer;
    private TextToSpeech tts;
    private boolean ready = false;
    private boolean speaking = false;
    private boolean stopped = false;
    private String pendingSpeech = null;
    private int recognitionLanguageIndex = 0;
    private int consecutiveRecognitionErrors = 0;

    @Override public void onCreate() {
        super.onCreate();
        createChannel();
        Intent open = new Intent(this, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(this, CHANNEL)
            .setContentTitle("INET AI is active")
            .setContentText("Voice assistant is listening. Tap to open INET AI.")
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentIntent(pi).setOngoing(true).build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(7, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
        else startForeground(7, n);

        tts = new TextToSpeech(this, this);
        if (SpeechRecognizer.isRecognitionAvailable(this)) {
            recognizer = SpeechRecognizer.createSpeechRecognizer(this);
            recognizer.setRecognitionListener(listener);
            listen();
        } else {
            queueSpeech("Hindi available ang speech recognition sa device na ito. Tingnan ang Google speech services.");
        }
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL, "INET AI voice assistant", NotificationManager.IMPORTANCE_LOW);
            getSystemService(NotificationManager.class).createNotificationChannel(channel);
        }
    }

    @Override public void onInit(int status) {
        if (status != TextToSpeech.SUCCESS || tts == null) {
            ready = false;
            return;
        }
        int languageStatus = tts.setLanguage(new Locale("fil", "PH"));
        if (languageStatus < TextToSpeech.LANG_AVAILABLE) {
            languageStatus = tts.setLanguage(new Locale("en", "PH"));
        }
        if (languageStatus < TextToSpeech.LANG_AVAILABLE) {
            languageStatus = tts.setLanguage(Locale.US);
        }
        ready = languageStatus >= TextToSpeech.LANG_AVAILABLE;
        tts.setSpeechRate(0.95f);
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String utteranceId) {}
            @Override public void onDone(String utteranceId) {
                mainHandler.post(() -> {
                    speaking = false;
                    restart();
                });
            }
            @Override public void onError(String utteranceId) {
                mainHandler.post(() -> {
                    speaking = false;
                    restart();
                });
            }
            @Override public void onError(String utteranceId, int errorCode) { onError(utteranceId); }
        });
        if (ready && pendingSpeech != null) {
            String message = pendingSpeech;
            pendingSpeech = null;
            say(message);
        }
    }

    private void queueSpeech(String text) {
        if (!ready || tts == null) {
            pendingSpeech = text;
            return;
        }
        say(text);
    }

    private void listen() {
        if (stopped || recognizer == null || speaking) return;
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, RECOGNITION_LANGUAGES[recognitionLanguageIndex]);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, RECOGNITION_LANGUAGES[recognitionLanguageIndex]);
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3);
        intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName());
        try {
            recognizer.startListening(intent);
        } catch (Exception error) {
            scheduleRestart(1800);
        }
    }

    private final RecognitionListener listener = new RecognitionListener() {
        @Override public void onReadyForSpeech(android.os.Bundle params) {
            consecutiveRecognitionErrors = 0;
        }
        @Override public void onBeginningOfSpeech() {}
        @Override public void onRmsChanged(float rmsdB) {}
        @Override public void onBufferReceived(byte[] buffer) {}
        @Override public void onEndOfSpeech() {}
        @Override public void onError(int error) {
            if (error == SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED ||
                error == SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE) {
                if (recognitionLanguageIndex < RECOGNITION_LANGUAGES.length - 1) {
                    recognitionLanguageIndex++;
                    scheduleRestart(500);
                    return;
                }
                queueSpeech("Hindi suportado ang Filipino o Bisaya speech recognition sa kasalukuyang speech service. Maaari mong subukan ang English o i-install ang Filipino voice recognition sa Google.");
                scheduleRestart(2500);
                return;
            }
            consecutiveRecognitionErrors++;
            long delay = (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT)
                ? 900 : Math.min(6000, 1200L * consecutiveRecognitionErrors);
            scheduleRestart(delay);
        }
        @Override public void onResults(android.os.Bundle results) {
            ArrayList<String> matches = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            if (matches != null && !matches.isEmpty()) {
                consecutiveRecognitionErrors = 0;
                handle(matches.get(0));
            } else scheduleRestart(900);
        }
        @Override public void onPartialResults(android.os.Bundle partialResults) {}
        @Override public void onEvent(int eventType, android.os.Bundle params) {}
    };

    private void handle(String raw) {
        String q = raw == null ? "" : raw.trim();
        String s = q.toLowerCase(Locale.ROOT);
        if (s.isEmpty()) { restart(); return; }
        if (s.matches(".*\\b(kumusta|kamusta|hello|hi|maayong buntag|maayong hapon|maayong gabii)\\b.*")) {
            say("HI BOSS INET AKO ANG EYONG KONSINSYA ANONG MA E TOTOLONG KO");
        } else if (s.contains("oras") || s.equals("time") || s.contains("unsay oras")) {
            say("Ang oras ngayon ay " + java.text.DateFormat.getTimeInstance(java.text.DateFormat.SHORT).format(new java.util.Date()));
        } else if (s.contains("petsa") || s.equals("date")) {
            say("Ngayon ay " + java.text.DateFormat.getDateInstance(java.text.DateFormat.FULL, new Locale("fil", "PH")).format(new java.util.Date()));
        } else if (s.contains("buksan") || s.startsWith("open ") || s.startsWith("ablihi ")) {
            launchApp(s);
        } else if (s.startsWith("hanapin sa google ") || s.startsWith("search google ") || s.startsWith("google ")) {
            String query = q.replaceFirst("(?i)^(hanapin sa google|search google|google)\\s+", "");
            say("Hinahanap ko sa Google ang " + query);
            Intent web = new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com/search?q=" + Uri.encode(query)));
            web.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(web);
        } else {
            openChatGPTForQuestion();
        }
    }

    private void openChatGPTForQuestion() {
        say("Binubuksan ko ang ChatGPT. Doon mo itanong ang gusto mong malaman, Boss.");
        mainHandler.postDelayed(() -> {
            try {
                Intent app = getPackageManager().getLaunchIntentForPackage("com.openai.chatgpt");
                if (app != null) {
                    app.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(app);
                } else {
                    Intent web = new Intent(Intent.ACTION_VIEW, Uri.parse("https://chatgpt.com/"));
                    web.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(web);
                }
            } catch (Exception error) {
                say("Hindi ko mabuksan ang ChatGPT. I-install ang official ChatGPT app o tingnan ang internet.");
            }
        }, 900);
    }

    private void askInetBrain(String question) {
        SharedPreferences prefs = getSharedPreferences("MainActivity", MODE_PRIVATE);
        String base = prefs.getString("backend_url", "").trim().replaceAll("/+$", "");
        String accessToken = prefs.getString("backend_token", "").trim();
        if (base.isEmpty()) {
            say("Hindi ko pa alam ang sagot na iyan, Boss. Kailangan munang ikonekta ang secure AI server sa settings.");
            return;
        }
        speaking = true;
        new Thread(() -> {
            HttpURLConnection connection = null;
            try {
                URL url = new URL(base + "/api/chat");
                connection = (HttpURLConnection) url.openConnection();
                connection.setRequestMethod("POST");
                connection.setConnectTimeout(15000);
                connection.setReadTimeout(45000);
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                if (!accessToken.isEmpty()) connection.setRequestProperty("Authorization", "Bearer " + accessToken);
                JSONObject payload = new JSONObject();
                payload.put("message", question);
                payload.put("task", "general");
                payload.put("useWeb", false);
                payload.put("saveKnowledge", prefs.getBoolean("save_knowledge", false));
                byte[] bytes = payload.toString().getBytes(StandardCharsets.UTF_8);
                try (OutputStream out = connection.getOutputStream()) { out.write(bytes); }
                int code = connection.getResponseCode();
                InputStream stream = code >= 200 && code < 300 ? connection.getInputStream() : connection.getErrorStream();
                StringBuilder response = new StringBuilder();
                try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = reader.readLine()) != null) response.append(line);
                }
                JSONObject result = new JSONObject(response.toString());
                String answer = result.optString("answer", "");
                if (answer.isEmpty()) {
                    String error = result.optString("error", "Wala pang available na AI provider.");
                    answer = "Pasensya na Boss. " + error;
                }
                String spoken = answer;
                mainHandler.post(() -> say(spoken));
            } catch (Exception error) {
                mainHandler.post(() -> say("Hindi ko makontak ang AI server. Tingnan ang internet, access token at server URL."));
            } finally {
                if (connection != null) connection.disconnect();
            }
        }).start();
    }

    private void launchApp(String command) {
        String requested = command.replaceFirst("(?i)^(buksan|open|i-open|ablihan|ablihi)\\s+", "").trim();
        String target = normalizeAppName(requested);
        if (target.isEmpty()) { say("Sabihin ang pangalan ng app na bubuksan."); return; }

        PackageManager pm = getPackageManager();
        ApplicationInfo best = null;
        int bestScore = 0;
        try {
            for (ApplicationInfo app : pm.getInstalledApplications(PackageManager.GET_META_DATA)) {
                if (app.packageName.equals(getPackageName())) continue;
                Intent launch = pm.getLaunchIntentForPackage(app.packageName);
                if (launch == null) continue;
                String label = normalizeAppName(pm.getApplicationLabel(app).toString());
                if (label.isEmpty()) continue;
                int score = 0;
                if (label.equals(target)) score = 100;
                else if (label.startsWith(target) || target.startsWith(label)) score = 75;
                else if (label.contains(target) || target.contains(label)) score = 55;
                else {
                    for (String word : target.split(" ")) {
                        if (word.length() > 2 && label.contains(word)) score += 15;
                    }
                }
                if (score > bestScore) { bestScore = score; best = app; }
            }
        } catch (Exception ignored) {}

        if (best == null || bestScore < 45) {
            say("Hindi ko makita ang app na " + requested + " sa mga naka-install na app. Subukan ang eksaktong pangalan nito.");
            return;
        }
        final String packageName = best.packageName;
        final String appName = pm.getApplicationLabel(best).toString();
        say("Binubuksan ko ang " + appName + ".");
        mainHandler.postDelayed(() -> {
            try {
                Intent launch = pm.getLaunchIntentForPackage(packageName);
                if (launch != null) {
                    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(launch);
                }
            } catch (Exception ignored) {
                say("Hindi ko mabuksan ang " + appName + ".");
            }
        }, 700);
    }

    private String normalizeAppName(String value) {
        return value == null ? "" : value.toLowerCase(Locale.ROOT)
            .replaceAll("[^\\p{L}\\p{N} ]", " ")
            .replaceAll("\\s+", " ").trim();
    }

    private void say(String text) {
        if (text == null || text.trim().isEmpty()) {
            speaking = false;
            restart();
            return;
        }
        if (tts == null || !ready) {
            pendingSpeech = text;
            speaking = true;
            return;
        }
        speaking = true;
        int result = tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, UTTERANCE_ID);
        if (result == TextToSpeech.ERROR) {
            speaking = false;
            if (tts.setLanguage(Locale.US) >= TextToSpeech.LANG_AVAILABLE) {
                tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, UTTERANCE_ID);
                speaking = true;
            } else {
                queueSpeech("May problema sa voice output. I-install o i-update ang Google Speech Services at text to speech sa settings ng OPPO.");
                scheduleRestart(2500);
            }
        }
    }

    private void scheduleRestart(long delayMs) {
        if (stopped) return;
        mainHandler.removeCallbacks(restartRunnable);
        mainHandler.postDelayed(restartRunnable, delayMs);
    }

    private final Runnable restartRunnable = this::listen;

    private void restart() {
        scheduleRestart(900);
    }

    @Override public IBinder onBind(Intent intent) { return null; }
    @Override public int onStartCommand(Intent intent, int flags, int startId) { return START_STICKY; }
    @Override public void onDestroy() {
        stopped = true;
        mainHandler.removeCallbacksAndMessages(null);
        if (recognizer != null) { recognizer.destroy(); recognizer = null; }
        if (tts != null) { tts.stop(); tts.shutdown(); }
        super.onDestroy();
    }
}
