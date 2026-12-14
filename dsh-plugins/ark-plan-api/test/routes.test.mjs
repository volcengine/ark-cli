// Keeps index.js in sync with the shipped bundle patch: `index.js` re-adds the
// routes a profile-level `llm-pi-ai` patch replaced, and it can only repair
// what it knows about.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { ROUTES } from "../index.js";

const patch = parse(readFileSync(new URL("../cordis.patch.yml", import.meta.url), "utf8"));

test("the bundle patch targets the shared llm-pi-ai row", () => {
  const row = patch.find((entry) => entry.id === "llm-pi-ai");
  assert.ok(row, "cordis.patch.yml must patch the llm-pi-ai row");
  assert.ok(row.config?.providers && Object.keys(row.config.providers).length > 0, "it must declare providers");
});

test("index.js declares exactly the routes the patch declares", () => {
  const declared = patch.find((entry) => entry.id === "llm-pi-ai").config.providers;
  assert.deepEqual(Object.keys(ROUTES).sort(), Object.keys(declared).sort());
  assert.deepEqual(ROUTES, declared);
});

test("every route addresses a bearer-authenticated OpenAI-compatible endpoint", () => {
  for (const [id, route] of Object.entries(ROUTES)) {
    assert.equal(route.api, "openai-completions", `${id} must use openai-completions so discovery sends a bearer token`);
    assert.match(route.baseURL, /\/v3$/, `${id} must point at the /v3 OpenAI-compatible data plane`);
    assert.ok(route.apiKeyEnv, `${id} must name a credential ref`);
    assert.ok(Array.isArray(route.models) && route.models.length > 0, `${id} must declare at least one model`);
  }
});
