# INET AI — ChatGPT Launcher

INET AI is a lightweight Android voice launcher for the official ChatGPT app.

## What it does
- Opens the installed official ChatGPT Android app with the **OPEN CHATGPT** button.
- If ChatGPT is not installed, opens https://chatgpt.com/ in the browser.
- Voice assistant supports Filipino, Bisaya, and English recognition where the device speech service supports them.
- Say **“Open ChatGPT”** to launch ChatGPT by voice.
- Other general spoken questions open ChatGPT so the user can ask there.
- Keeps the custom INET AI greeting: “HI BOSS INET AKO ANG EYONG KONSINSYA ANONG MA E TOTOLONG KO”.

## Important: what this version does not do
This version does **not** embed ChatGPT inside INET AI and does not send questions to the OpenAI API. It opens the official ChatGPT app or website. Sign in to ChatGPT there. A ChatGPT subscription or API key is not included with this Android launcher.

## Android permissions
- Microphone permission is required for voice commands.
- Notification permission is requested on Android 13+ so the foreground voice service can show its status.
- To use the app-launch button, install the official ChatGPT app from Google Play. The website fallback works in a browser.

## Build
Open the project in Android Studio and build the app using the Android Gradle plugin configuration in `app/build.gradle`.
