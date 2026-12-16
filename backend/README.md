# INET AI Multi-Brain Backend

Node.js 20+ service. Provider API keys stay on the server. The default automatic provider order is Groq first, Gemini second, then optional OpenAI, DeepSeek, and Claude fallbacks. The first provider that returns a valid answer is used.

## Free-first provider priority

1. Groq — primary provider when `GROQ_API_KEY` is configured.
2. Gemini — backup provider when `GEMINI_API_KEY` is configured.
3. OpenAI — optional paid fallback when `OPENAI_API_KEY` is configured.
4. DeepSeek and Claude — optional additional fallbacks.

The app does not require OpenAI to be configured. Free tiers have provider-specific rate limits and can change; requests may fail or pause when a quota is reached.

## Providers and default models

- Groq: `GROQ_API_KEY` (default model: `openai/gpt-oss-120b`; override with `GROQ_MODEL`)
- Gemini: `GEMINI_API_KEY` (default model: `gemini-3.5-flash-lite`; override with `GEMINI_MODEL`)
- OpenAI: `OPENAI_API_KEY` (default model: `gpt-4.1-mini`; optional fallback)
- Anthropic Claude: `ANTHROPIC_API_KEY`
- DeepSeek: `DEEPSEEK_API_KEY`
- Optional web research: `TAVILY_API_KEY`

## Deploy on Render

1. Root Directory: `backend`.
2. Runtime: Node.
3. Build command: `npm install`.
4. Start command: `npm start`.
5. Add `GROQ_API_KEY` in Render Environment to enable the primary free-tier provider.
6. Add `GEMINI_API_KEY` in Render Environment to enable the backup provider.
7. Keep `INET_AI_ACCESS_TOKEN` private and enter the same value in the Android app.
8. Optional paid/additional provider keys can be added as server environment variables. Never put provider keys in the Android APK, browser code, or public repository.
9. Set `PROVIDER_ENCRYPTION_KEY` to 64 random hexadecimal characters if using encrypted custom providers.
10. Keep a persistent disk mounted at `DATA_DIR` if you want saved provider configuration and approved learning notes to survive restarts.

OpenAI API usage is billed separately from a ChatGPT app subscription or ChatGPT plan. INET AI can operate without an OpenAI API key when Groq or Gemini is configured.

## Endpoints

- `GET /health` — service status and configured provider names.
- `POST /api/chat` — JSON body: `{ "message": "...", "task": "general|coding|research", "useWeb": false, "saveKnowledge": false, "history": [] }`.

Knowledge is saved only when the client explicitly sends `saveKnowledge: true`. Web research is optional and requires Tavily.
