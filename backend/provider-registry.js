import { randomUUID, createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const file = (dir) => path.join(dir, "providers.enc.json");
function keyFrom(env) {
  const raw = env.PROVIDER_ENCRYPTION_KEY || "";
  if (!/^[a-f0-9]{64}$/i.test(raw)) throw new Error("PROVIDER_ENCRYPTION_KEY must be 64 hex characters (32 bytes).");
  return Buffer.from(raw, "hex");
}
function encrypt(value, key) {
  const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return { iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), data: data.toString("base64") };
}
function decrypt(value, key) {
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(value.iv, "base64"));
  decipher.setAuthTag(Buffer.from(value.tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(value.data, "base64")), decipher.final()]).toString("utf8");
}
export function adminAuthorized(req, env = process.env) {
  const token = env.INET_AI_ACCESS_TOKEN;
  return Boolean(token && req.headers.authorization === "Bearer " + token);
}
export async function listProviders(dir, env = process.env) {
  let raw;
  try { raw = await readFile(file(dir), "utf8"); }
  catch (error) { if (error.code === "ENOENT") return []; throw error; }
  const key = keyFrom(env);
  const stored = JSON.parse(raw);
  return stored.map(({ secret, ...item }) => ({ ...item, secret, hasApiKey: Boolean(secret), apiKey: decrypt(secret, key) }));
}
export async function publicProviders(dir, env = process.env) {
  return (await listProviders(dir, env)).map(({ id, name, baseUrl, model, enabled, hasApiKey, createdAt, updatedAt }) => ({
    id, name, baseUrl, model, enabled, hasApiKey, createdAt, updatedAt
  }));
}
export async function saveProvider(dir, input, env = process.env) {
  const key = keyFrom(env);
  const name = String(input.name || "").trim().slice(0, 60);
  const baseUrl = String(input.baseUrl || "").trim().replace(/\/+$/, "");
  const model = String(input.model || "").trim().slice(0, 120);
  const apiKey = String(input.apiKey || "").trim();
  if (!name || !model || !apiKey || !/^https:\/\//i.test(baseUrl)) throw new Error("Name, HTTPS base URL, model, and API key are required.");
  const url = new URL(baseUrl);
  if (url.username || url.password) throw new Error("Do not put credentials in the provider URL.");
  const items = await listProviders(dir, env);
  const id = String(input.id || randomUUID()).slice(0, 64);
  const old = items.find(x => x.id === id);
  const next = { id, name, baseUrl, model, enabled: input.enabled !== false, secret: encrypt(apiKey, key), createdAt: old?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString() };
  const stored = items.filter(x => x.id !== id).map(({ apiKey: _apiKey, ...x }) => x);
  stored.push(next);
  await mkdir(dir, { recursive: true });
  await writeFile(file(dir), JSON.stringify(stored, null, 2), { mode: 0o600 });
  return { id, name, baseUrl, model, enabled: next.enabled, hasApiKey: true, updatedAt: next.updatedAt };
}
export async function removeProvider(dir, id, env = process.env) {
  keyFrom(env);
  const items = await listProviders(dir, env);
  const next = items.filter(x => x.id !== id).map(({ apiKey, ...x }) => x);
  if (next.length === items.length) return false;
  await writeFile(file(dir), JSON.stringify(next, null, 2), { mode: 0o600 });
  return true;
}
