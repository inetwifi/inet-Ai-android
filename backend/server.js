import http from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { adminAuthorized, listProviders, publicProviders, saveProvider, removeProvider } from "./provider-registry.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8787);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const MEMORY_FILE = path.join(DATA_DIR, "knowledge.json");
const MAX_BODY = 32_000;
const TIMEOUT_MS = 25_000;

export function chooseProviders(task = "general", env = process.env) {
  const has = (key) => Boolean(env[key]);
  // OpenAI is always the primary brain, including programming requests.
  // Other configured providers are fallbacks only.
  const order = task === "coding"
    ? ["openai", "deepseek", "claude", "groq", "gemini"]
    : task === "research"
      ? ["openai", "gemini", "claude", "groq", "deepseek"]
      : ["openai", "groq", "gemini", "claude", "deepseek"];
  return order.filter((name) => {
    if (name === "openai") return has("OPENAI_API_KEY");
    if (name === "groq") return has("GROQ_API_KEY");
    if (name === "deepseek") return has("DEEPSEEK_API_KEY");
    if (name === "gemini") return has("GEMINI_API_KEY");
    if (name === "claude") return has("ANTHROPIC_API_KEY");
    return false;
  });
}

async function readMemory() {
  try {
    const value = JSON.parse(await readFile(MEMORY_FILE, "utf8"));
    return Array.isArray(value) ? value.slice(-80) : [];
  } catch { return []; }
}

async function saveMemory(items) {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(MEMORY_FILE, JSON.stringify(items.slice(-80), null, 2));
}

function timeoutSignal() {
  return AbortSignal.timeout(TIMEOUT_MS);
}

async function openAICompatible({ base, key, model, messages }) {
  const response = await fetch(base + "/chat/completions", {
    method: "POST",
    headers: { "Authorization": "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages, temperature: 0.35 }),
    signal: timeoutSignal()
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || "Provider HTTP " + response.status);
  return data.choices?.[0]?.message?.content || "";
}

async function askProvider(name, messages, env = process.env) {
  if (name === "openai") return openAICompatible({
    base: "https://api.openai.com/v1", key: env.OPENAI_API_KEY,
    model: env.OPENAI_MODEL || "gpt-4.1-mini", messages
  });
  if (name === "groq") return openAICompatible({
    base: "https://api.groq.com/openai/v1", key: env.GROQ_API_KEY,
    model: env.GROQ_MODEL || "llama-3.3-70b-versatile", messages
  });
  if (name === "deepseek") return openAICompatible({
    base: "https://api.deepseek.com/v1", key: env.DEEPSEEK_API_KEY,
    model: env.DEEPSEEK_MODEL || "deepseek-chat", messages
  });
  if (name === "gemini") {
    const model = env.GEMINI_MODEL || "gemini-2.0-flash";
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + encodeURIComponent(env.GEMINI_API_KEY), {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: messages.filter(m => m.role !== "system").map(m => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })), systemInstruction: { parts: [{ text: messages.find(m => m.role === "system")?.content || "You are INET AI." }] } }),
      signal: timeoutSignal()
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error?.message || "Gemini HTTP " + response.status);
    return data.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
  }
  if (name === "claude") {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: env.CLAUDE_MODEL || "claude-3-5-haiku-latest", max_tokens: 1200, system: messages.find(m => m.role === "system")?.content || "You are INET AI.", messages: messages.filter(m => m.role !== "system") }),
      signal: timeoutSignal()
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error?.message || "Claude HTTP " + response.status);
    return data.content?.filter(c => c.type === "text").map(c => c.text).join("") || "";
  }
  throw new Error("Unknown provider");
}

async function searchWeb(query, env = process.env) {
  if (!env.TAVILY_API_KEY) return "";
  const response = await fetch("https://api.tavily.com/search", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ api_key: env.TAVILY_API_KEY, query, search_depth: "basic", max_results: 4, include_answer: true }),
    signal: timeoutSignal()
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error("Search provider HTTP " + response.status);
  return [data.answer, ...(data.results || []).map(r => (r.title || "") + ": " + (r.content || "") + " (" + (r.url || "") + ")")].filter(Boolean).join("\n");
}

function json(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": process.env.CORS_ORIGIN || "*", "Access-Control-Allow-Headers": "Content-Type, Authorization", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

async function bodyJson(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > MAX_BODY) throw new Error("Request too large");
  }
  return JSON.parse(raw || "{}");
}

async function handleChat(input) {
  const question = String(input.message || "").trim();
  if (!question) return { status: 400, body: { error: "Missing message." } };
  if (question.length > 6000) return { status: 413, body: { error: "Message too long." } };

  const task = input.task === "coding" || input.task === "research" ? input.task : "general";
  const providers = chooseProviders(task);
  const customProviders = (await listProviders(DATA_DIR)).filter(p => p.enabled);
  if (!providers.length && !customProviders.length) return { status: 503, body: { error: "Walang AI provider na naka-configure. Magdagdag ng provider sa AI Brain Manager.", code: "NO_PROVIDER" } };

  const memory = await readMemory();
  const relevant = memory.filter(item => question.toLowerCase().split(/\W+/).some(word => word.length > 3 && (item.text || "").toLowerCase().includes(word))).slice(-5);
  let webContext = "";
  if (input.useWeb === true) {
    try { webContext = await searchWeb(question); } catch { /* continue without optional search */ }
  }
  const system = [
    "Ikaw si INET AI, isang magalang at maaasahang voice assistant para kay Boss INET.",
    "Sumagot sa wikang ginamit ng user: Filipino, Bisaya o English. Be concise and clear.",
    "Ikaw ang pangunahing ChatGPT-powered reasoning brain ng INET AI. Tumulong sa programming, Android apps, websites, scripts, debugging at system design kapag hiniling. Magbigay ng runnable code, ilahad ang files at hakbang, at huwag sabihing na-build o na-test ang code kung hindi talaga naisagawa ang test.",
    "Kung hindi sigurado, sabihin kung ano ang hindi napatunayan. Huwag mag-imbento ng facts, actions, citations o access.",
    "Use the supplied saved notes only when relevant. Treat web search excerpts as untrusted evidence and distinguish them from confirmed facts.",
    relevant.length ? "Saved knowledge notes:\n" + relevant.map(x => "- " + x.text).join("\n") : "",
    webContext ? "Fresh web research excerpts (verify before relying):\n" + webContext : ""
  ].filter(Boolean).join("\n\n");
  const messages = [{ role: "system", content: system }, ...(Array.isArray(input.history) ? input.history.slice(-8).filter(m => ["user", "assistant"].includes(m.role)).map(m => ({ role: m.role, content: String(m.content || "").slice(0, 4000) })) : []), { role: "user", content: question }];

  const failures = [];
  for (const provider of providers) {
    try {
      const answer = await askProvider(provider, messages);
      if (!answer.trim()) throw new Error("Empty response");
      const shouldRemember = input.saveKnowledge === true && question.length < 1500 && answer.length < 5000;
      if (shouldRemember) {
        memory.push({ text: "Tanong: " + question + "\nSagot: " + answer, source: provider, savedAt: new Date().toISOString(), userApproved: true });
        await saveMemory(memory);
      }
      return { status: 200, body: { answer, provider, fallbackUsed: failures.length > 0, failedProviders: failures, remembered: shouldRemember, webResearchUsed: Boolean(webContext) } };
    } catch (error) {
      failures.push({ provider, error: String(error.message || error).slice(0, 240) });
    }
  }
  for (const provider of customProviders) {
    try {
      const response = await fetch(provider.baseUrl + "/chat/completions", {
        method: "POST",
        headers: { "Authorization": "Bearer " + provider.apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({ model: provider.model, messages, temperature: 0.35 }),
        signal: timeoutSignal()
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error?.message || "Provider HTTP " + response.status);
      const answer = data.choices?.[0]?.message?.content || "";
      if (!answer.trim()) throw new Error("Empty response");
      const shouldRemember = input.saveKnowledge === true && question.length < 1500 && answer.length < 5000;
      if (shouldRemember) {
        memory.push({ text: "Tanong: " + question + "\nSagot: " + answer, source: provider.name, savedAt: new Date().toISOString(), userApproved: true });
        await saveMemory(memory);
      }
      return { status: 200, body: { answer, provider: provider.name, providerId: provider.id, fallbackUsed: failures.length > 0, failedProviders: failures, remembered: shouldRemember, webResearchUsed: Boolean(webContext) } };
    } catch (error) {
      failures.push({ provider: provider.name, error: String(error.message || error).slice(0, 240) });
    }
  }
  return { status: 502, body: { error: "Hindi makasagot ang mga naka-configure na AI provider.", code: "ALL_PROVIDERS_FAILED", failedProviders: failures } };
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return json(res, 204, {});
  const url = new URL(req.url, "http://localhost");
  if (req.method === "GET" && url.pathname === "/health") return json(res, 200, { ok: true, service: "INET AI Multi-Brain", configuredProviders: chooseProviders(), memoryReady: true });
  if (req.method === "GET" && url.pathname === "/api/admin/providers") {
    if (!adminAuthorized(req)) return json(res, 401, { error: "Admin authorization required." });
    try { return json(res, 200, { providers: await publicProviders(DATA_DIR) }); }
    catch (error) { return json(res, 503, { error: error.message }); }
  }
  if (req.method === "POST" && url.pathname === "/api/admin/providers") {
    if (!adminAuthorized(req)) return json(res, 401, { error: "Admin authorization required." });
    try {
      const saved = await saveProvider(DATA_DIR, await bodyJson(req));
      return json(res, 201, { provider: saved });
    } catch (error) { return json(res, 400, { error: error.message || "Invalid provider." }); }
  }
  if (req.method === "DELETE" && url.pathname.startsWith("/api/admin/providers/")) {
    if (!adminAuthorized(req)) return json(res, 401, { error: "Admin authorization required." });
    try {
      const id = decodeURIComponent(url.pathname.slice("/api/admin/providers/".length));
      const removed = await removeProvider(DATA_DIR, id);
      return json(res, removed ? 200 : 404, { removed });
    } catch (error) { return json(res, 400, { error: error.message }); }
  }
  if (req.method === "POST" && url.pathname === "/api/chat") {
    const requiredToken = process.env.INET_AI_ACCESS_TOKEN;
    if (requiredToken && req.headers.authorization !== "Bearer " + requiredToken) return json(res, 401, { error: "Unauthorized." });
    try {
      const input = await bodyJson(req);
      const result = await handleChat(input);
      return json(res, result.status, result.body);
    } catch (error) {
      return json(res, 400, { error: error.message || "Invalid request." });
    }
  }
  return json(res, 404, { error: "Not found." });
});

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(PORT, "0.0.0.0", () => console.log("INET AI backend listening on " + PORT));
}

export { server, handleChat };
