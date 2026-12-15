import test from "node:test";
import assert from "node:assert/strict";
import { chooseProviders } from "./server.js";

test("automatic router selects only configured providers in task order", () => {
  const env = { GROQ_API_KEY: "g", GEMINI_API_KEY: "m", DEEPSEEK_API_KEY: "d" };
  assert.deepEqual(chooseProviders("general", env), ["groq", "gemini", "deepseek"]);
  assert.deepEqual(chooseProviders("coding", env), ["deepseek", "groq", "gemini"]);
  assert.deepEqual(chooseProviders("research", env), ["gemini", "groq", "deepseek"]);
});

test("router returns no providers when no API keys are configured", () => {
  assert.deepEqual(chooseProviders("general", {}), []);
});

test("router supports all configured provider adapters", () => {
  const env = { OPENAI_API_KEY: "a", GROQ_API_KEY: "b", GEMINI_API_KEY: "c", ANTHROPIC_API_KEY: "d", DEEPSEEK_API_KEY: "e" };
  assert.deepEqual(chooseProviders("general", env), ["openai", "groq", "gemini", "claude", "deepseek"]);
});
