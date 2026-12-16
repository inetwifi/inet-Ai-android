# INET AI — Multi-Brain Voice Assistant

INET AI is a browser-based voice assistant and Android companion app. The web app recognizes speech when the browser supports the Web Speech API, sends questions to the INET AI Multi-Brain backend, and reads answers aloud with browser text-to-speech.

## Live services

- Web app: https://inetwifi.github.io/inet-Ai-android/
- Multi-Brain backend: https://inet-ai-multibrain.onrender.com
- Health check: https://inet-ai-multibrain.onrender.com/health

## Automatic AI routing

The backend selects the first configured provider in this order:

1. Groq
2. Gemini
3. OpenAI (optional fallback)
4. DeepSeek (optional fallback)
5. Claude (optional fallback)

If a provider fails, the backend attempts the next configured provider. The response includes the provider name and whether fallback was used.

## First-time web app setup

1. Open the web app over HTTPS.
2. Expand **AI Server Settings**.
3. Keep the server URL as `https://inet-ai-multibrain.onrender.com`.
4. If Render has `INET_AI_ACCESS_TOKEN` configured, enter the same token in the app settings. If the server does not require a token, leave this field blank.
5. Tap **I-save ang Settings**.
6. Type a question or tap the microphone and speak.

The browser saves the server URL and access token locally on that device. Do not share the token or place provider API keys in the browser app.

## Voice behavior

- Saying “kumosta”, “kumusta”, or “kamusta” triggers Boss INET's requested greeting.
- Time, date, basic calculations, Google search, and supported website shortcuts are handled locally.
- Other questions are sent to the Multi-Brain backend.
- The app shows the responding provider and indicates when a backup provider was used.
- Browser speech recognition depends on browser support, microphone permission, HTTPS, and internet connectivity.

## Backend configuration

Configure provider keys only in the Render service environment. Never put Groq, Gemini, OpenAI, or other provider API keys in the Android app, web app, or public repository. The same private `INET_AI_ACCESS_TOKEN` must be configured in Render and in the app when token protection is enabled.

See [backend/README.md](backend/README.md) for provider setup and API details.
