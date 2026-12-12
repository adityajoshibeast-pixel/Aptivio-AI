import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";

const modulePath = (relativePath) => fileURLToPath(new URL(relativePath, import.meta.url));

function loadTypeScriptModule(path, mocks = {}) {
  const compiled = ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const loadedModule = { exports: {} };
  const defaultRequire = createRequire(path);
  const mockRequire = (name) => Object.hasOwn(mocks, name) ? mocks[name] : defaultRequire(name);
  new Function("require", "module", "exports", compiled)(mockRequire, loadedModule, loadedModule.exports);
  return loadedModule.exports;
}

const radarQuery = loadTypeScriptModule(modulePath("./radar-query.ts"));

const filters = (changes = {}) => ({ ...radarQuery.DEFAULT_RADAR_FILTERS, ...changes });

test("builds a default India query with sort and no cursor", () => {
  const params = radarQuery.buildOpportunitySearchParams(filters());
  assert.equal(params.get("country"), "India");
  assert.equal(params.get("sort"), "newest");
  assert.equal(params.has("cursor"), false);
  assert.equal(params.has("keyword"), false);
  assert.equal(params.has("provider"), false);
  assert.equal(params.has("experienceLevel"), false);
});

test("trims text filters, keeps list filters, and forwards the continuation cursor", () => {
  const params = radarQuery.buildOpportunitySearchParams(filters({
    keyword: "  data analyst  ",
    provider: "himalayas",
    category: "  Engineering ",
    employmentType: "Full Time",
    remoteEligibility: "india",
    experienceLevel: " Entry-level ",
    sort: "salary",
  }), "opaque-cursor");
  assert.equal(params.get("keyword"), "data analyst");
  assert.equal(params.get("provider"), "himalayas");
  assert.equal(params.get("category"), "Engineering");
  assert.equal(params.get("employmentType"), "Full Time");
  assert.equal(params.get("remoteEligibility"), "india");
  assert.equal(params.get("experienceLevel"), "Entry-level");
  assert.equal(params.get("sort"), "salary");
  assert.equal(params.get("cursor"), "opaque-cursor");
});

test("omits a whitespace-only country instead of sending a blank filter", () => {
  const params = radarQuery.buildOpportunitySearchParams(filters({ country: "   " }));
  assert.equal(params.has("country"), false);
});

test("merges pages keeping the first copy of each provider listing", () => {
  const first = [
    { provider: "jobicy", externalId: "1", title: "First" },
    { provider: "himalayas", externalId: "h-1", title: "Second" },
  ];
  const second = [
    { provider: "jobicy", externalId: "1", title: "Duplicate" },
    { provider: "jobicy", externalId: "2", title: "Third" },
  ];
  const merged = radarQuery.mergeOpportunityPages(first, second);
  assert.deepEqual(merged.map((job) => `${job.provider}:${job.externalId}`), [
    "jobicy:1",
    "himalayas:h-1",
    "jobicy:2",
  ]);
  assert.equal(merged[0].title, "First");
});

test("unions saved IDs across pages", () => {
  const merged = radarQuery.mergeSavedIds(["a", "b"], ["b", "c"]);
  assert.deepEqual([...merged].sort(), ["a", "b", "c"]);
});
