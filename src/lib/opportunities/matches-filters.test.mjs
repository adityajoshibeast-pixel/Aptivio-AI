import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";

const modulePath = fileURLToPath(new URL("./matches-filters.ts", import.meta.url));

function loadTypeScriptModule(path) {
  const compiled = ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const loadedModule = { exports: {} };
  new Function("require", "module", "exports", compiled)(createRequire(path), loadedModule, loadedModule.exports);
  return loadedModule.exports;
}

const { matchesOpportunityFilters } = loadTypeScriptModule(modulePath);

function job(overrides = {}) {
  return {
    provider: "himalayas",
    externalId: "example",
    title: "Example role",
    location: null,
    country: null,
    remoteEligibility: null,
    category: null,
    employmentType: null,
    experienceLevel: null,
    salaryMin: null,
    salaryMax: null,
    ...overrides,
  };
}

test("country filter accepts matching countries and worldwide listings", () => {
  assert.equal(matchesOpportunityFilters(job({ country: "India" }), { country: "India" }), true);
  assert.equal(matchesOpportunityFilters(job({ location: "Pune, India" }), { country: "India" }), true);
  assert.equal(
    matchesOpportunityFilters(job({ location: "Remote worldwide", remoteEligibility: "Worldwide" }), { country: "India" }),
    true
  );
});

test("country filter rejects listings restricted to another country", () => {
  assert.equal(
    matchesOpportunityFilters(
      job({ country: "USA", location: "USA", remoteEligibility: "US only" }),
      { country: "India" }
    ),
    false
  );
});

test("remote eligibility filter rejects non-India listings", () => {
  assert.equal(
    matchesOpportunityFilters(job({ country: "Germany", location: "Berlin" }), { remoteEligibility: "india" }),
    false
  );
  assert.equal(
    matchesOpportunityFilters(job({ country: "India", location: "Bengaluru" }), { remoteEligibility: "india" }),
    true
  );
});

test("employment type and salary filters are applied", () => {
  assert.equal(
    matchesOpportunityFilters(job({ employmentType: "Part Time" }), { employmentType: "Full Time" }),
    false
  );
  assert.equal(
    matchesOpportunityFilters(job({ employmentType: "full_time" }), { employmentType: "Full Time" }),
    true
  );
  assert.equal(matchesOpportunityFilters(job({ salaryMax: 40 }), { salaryMin: 50 }), false);
  assert.equal(matchesOpportunityFilters(job({ salaryMin: 90 }), { salaryMax: 50 }), false);
  assert.equal(matchesOpportunityFilters(job({ salaryMin: 40, salaryMax: 90 }), { salaryMin: 50, salaryMax: 100 }), true);
});
