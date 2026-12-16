# INET AI Multi-Brain Backend

Node.js 20+ service. It keeps provider API keys on the server, uses OpenAI as the first-choice reasoning provider when configured, falls back to other configured providers, and can store user-approved learning notes.

## Provider priority
For general questions, the order is OpenAI, Groq, Gemini, Claude, then DeepSeek. OpenAI is selected first whenever `OPENAI_API_KEY` is present. If OpenAI is unavailable or fails, the backend tries the next configured provider.

## Providers
- OpenAI: `OPENAI_API_KEY` (default model: `gpt-4.1-mini`)
- Groq: `GROQ_API_KEY`
- Gemini: `GEMINI_API_KEY`
- Anthropic Claude: `ANTHROPIC_API_KEY`
- DeepSeek: `DEEPSEEK_API_KEY`
- Optional web research: `TAVILY_API_KEY`

## Deploy on Render
1. Root Directory: `backend`.
2. Runtime: Node.
3. Build command: `npm install`.
4. Start command: `npm start`.
5. Configure `OPENAI_API_KEY` in Render Environment to make ChatGPT/OpenAI the hidden primary brain. Keep this key private and server-side; do not put it in the Android APK or share it in chat.
6. Keep `INET_AI_ACCESS_TOKEN` private and enter the same value in the Android app.
7. Optional fallback provider keys can remain configured. The backend will try them if OpenAI fails.
8. Set `PROVIDER_ENCRYPTION_KEY` to 64 random hexadecimal characters if using encrypted custom providers.
9. Keep the persistent disk mounted at `DATA_DIR` if you want saved provider configuration and approved learning notes to survive restarts.

**Important billing note:** OpenAI API usage is billed separately from a ChatGPT app subscription or ChatGPT plan. The user needs an API account with billing enabled for API requests.

## Endpoints
- `GET /health` — service and configured provider status.
- `POST /api/chat` — JSON body: `{ "message": "...", "task": "general|coding|research", "useWeb": false, "saveKnowledge": false, "history": [] }`.

Knowledge is saved only when the client explicitly sends `saveKnowledge: true`. Web research is optional and requires Tavily.
