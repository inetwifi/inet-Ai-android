import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { chooseProviders } from "./server.js";
import { listProviders, publicProviders, removeProvider, saveProvider } from "./provider-registry.js";

const encryptionEnv = { PROVIDER_ENCRYPTION_KEY: "a".repeat(64) };

test("automatic router selects configured providers with free providers first", () => {
  const env = { GROQ_API_KEY: "g", GEMINI_API_KEY: "m", DEEPSEEK_API_KEY: "d" };
  const expected = ["groq", "gemini", "deepseek"];
  assert.deepEqual(chooseProviders("general", env), expected);
  assert.deepEqual(chooseProviders("coding", env), expected);
  assert.deepEqual(chooseProviders("research", env), expected);
});

test("router returns no providers when no API keys are configured", () => {
  assert.deepEqual(chooseProviders("general", {}), []);
});

test("router keeps OpenAI as an optional fallback after free providers", () => {
  const env = { OPENAI_API_KEY: "a", GROQ_API_KEY: "b", GEMINI_API_KEY: "c", ANTHROPIC_API_KEY: "d", DEEPSEEK_API_KEY: "e" };
  assert.deepEqual(chooseProviders("general", env), ["groq", "gemini", "openai", "deepseek", "claude"]);
});

test("custom provider credentials are encrypted at rest and never returned publicly", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "inet-ai-registry-"));
  try {
    const saved = await saveProvider(dir, {
      name: "Test Brain",
      baseUrl: "https://api.example.test/v1/",
      model: "test-model",
      apiKey: "secret-test-key"
    }, encryptionEnv);
    const disk = await readFile(path.join(dir, "providers.enc.json"), "utf8");
    assert.equal(disk.includes("secret-test-key"), false);
    const publicList = await publicProviders(dir, encryptionEnv);
    assert.equal(publicList.length, 1);
    assert.equal(publicList[0].id, saved.id);
    assert.equal(publicList[0].hasApiKey, true);
    assert.equal("apiKey" in publicList[0], false);
    assert.equal("secret" in publicList[0], false);
    const internal = await listProviders(dir, encryptionEnv);
    assert.equal(internal[0].apiKey, "secret-test-key");
    assert.equal(await removeProvider(dir, saved.id, encryptionEnv), true);
    assert.deepEqual(await publicProviders(dir, encryptionEnv), []);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("custom provider rejects non-HTTPS endpoints", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "inet-ai-registry-"));
  try {
    await assert.rejects(
      saveProvider(dir, { name: "Bad", baseUrl: "http://example.test/v1", model: "m", apiKey: "k" }, encryptionEnv),
      /HTTPS/
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
