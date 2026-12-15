# INET AI Multi-Brain Backend

Node.js 20+ service. It keeps provider API keys on the server, automatically selects configured providers, falls back when a provider fails, and can store user-approved learning notes.

## Providers
- OpenAI: `OPENAI_API_KEY`
- Groq: `GROQ_API_KEY`
- Gemini: `GEMINI_API_KEY`
- Anthropic Claude: `ANTHROPIC_API_KEY`
- DeepSeek: `DEEPSEEK_API_KEY`
- Optional web research: `TAVILY_API_KEY`

Add at least one provider key. Add two or more to enable failover. Provider keys must be configured as private host environment variables, never in Android source code.

## Deploy on Render
1. Create a new Web Service from this repository.
2. Set Root Directory to `backend`.
3. Runtime: Node.
4. Build command: `npm install` (no external packages required).
5. Start command: `npm start`.
6. Add provider keys in Render Environment. Set a long random `INET_AI_ACCESS_TOKEN` too; enter the same token in the Android app.
7. Add a persistent disk mounted at `/var/data` and set `DATA_DIR=/var/data` to retain approved knowledge notes across restarts.
8. Copy the HTTPS service URL into INET AI's Backend URL setting.

## Endpoints
- `GET /health` — service and configured provider status.
- `POST /api/chat` — JSON body: `{ "message": "...", "task": "general|coding|research", "useWeb": false, "saveKnowledge": false, "history": [] }`.

Knowledge is only saved when the client explicitly sends `saveKnowledge: true`. Web research is optional and requires Tavily. Provider availability and pricing depend on the user's own API accounts.
