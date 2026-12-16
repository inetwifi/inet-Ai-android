# INET AI — Hidden ChatGPT Brain

INET AI is an Android voice assistant that sends recognized speech to the private INET AI backend. The backend uses the OpenAI API as the primary reasoning provider when `OPENAI_API_KEY` is configured, and can fall back to other configured providers. INET AI reads the returned answer aloud using Android Text-to-Speech.

## Conversation flow
1. User speaks in Filipino, Bisaya, or English.
2. Android speech recognition converts speech to text.
3. INET AI sends the question to the private HTTPS backend at `POST /api/chat`.
4. The backend calls OpenAI first (when its key is configured) and returns the answer.
5. INET AI speaks the answer aloud. ChatGPT is not opened or shown.

## Configure the private server
- Server URL defaults to `https://inet-ai-multibrain.onrender.com`.
- Enter the same `INET_AI_ACCESS_TOKEN` configured in Render.
- Save the server settings in the Android app.
- Configure `OPENAI_API_KEY` in the Render service environment. The API key must stay on the server and must never be placed in the APK or shared in chat.
- OpenAI API billing is separate from a ChatGPT app subscription.

## Voice controls
- START LISTENING starts the foreground microphone service after permission is granted.
- PAUSE MICROPHONE stops it.
- Saying “kumusta” or “kamusta” uses the requested INET AI greeting.
- General spoken questions are sent to the hidden ChatGPT brain and the response is spoken back.

## Build
Open the project in Android Studio and build using the Android Gradle plugin in `app/build.gradle`. GitHub Actions also builds a debug APK on pushes affecting Android app files.
