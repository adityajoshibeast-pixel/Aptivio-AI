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

const directory = loadTypeScriptModule(modulePath("./source-directory.ts"));
const categories = directory.OFFICIAL_SOURCE_CATEGORIES;

const APPROVED_DESTINATIONS = {
  jobs: ["https://www.ncs.gov.in/"],
  internships: ["https://internship.aicte-india.org/internships"],
  apprenticeships: ["https://www.apprenticeshipindia.gov.in/"],
  scholarships: ["https://scholarships.gov.in/All-Scholarships"],
  competitions: ["https://www.mygov.in/home/do/"],
  "learning-certifications": ["https://swayam.gov.in/", "https://nptel.ac.in/"],
};

test("lists exactly the six approved categories in order", () => {
  assert.deepEqual(categories.map((category) => category.id), [
    "jobs",
    "internships",
    "apprenticeships",
    "scholarships",
    "competitions",
    "learning-certifications",
  ]);
});

test("every category is link-out only with ingestion permission pending", () => {
  for (const category of categories) {
    assert.equal(category.accessMethod, "link_out");
    assert.equal(category.permissionStatus, "pending");
    assert.equal("ingestionEnabled" in category, false);
  }
});

test("Jobs keeps Full-time and Part-time subtypes under the Jobs category", () => {
  const jobs = categories.find((category) => category.id === "jobs");
  assert.deepEqual(jobs.subtypes, ["Full-time", "Part-time"]);
});

test("each category links only to its approved official destination", () => {
  for (const category of categories) {
    assert.deepEqual(
      category.sources.map((source) => source.url),
      APPROVED_DESTINATIONS[category.id],
      `${category.id} destinations`
    );
  }
});

test("all source URLs are safe HTTPS links on official domains", () => {
  for (const category of categories) {
    assert.ok(category.sources.length > 0, `${category.id} has a source`);
    for (const source of category.sources) {
      const url = new URL(source.url);
      assert.equal(url.protocol, "https:");
      assert.ok(url.hostname.endsWith(".gov.in") || url.hostname.endsWith(".org") || url.hostname.endsWith(".app") || url.hostname.endsWith(".in"), source.url);
      assert.equal(url.username, "");
      assert.equal(url.password, "");
    }
  }
});

test("category and source identifiers are unique", () => {
  const categoryIds = categories.map((category) => category.id);
  assert.equal(new Set(categoryIds).size, categoryIds.length);
  const sourceIds = categories.flatMap((category) => category.sources.map((source) => source.id));
  assert.equal(new Set(sourceIds).size, sourceIds.length);
});

test("records source-specific restrictions, including the NPTEL certification fee", () => {
  const learning = categories.find((category) => category.id === "learning-certifications");
  const nptel = learning.sources.find((source) => source.id === "nptel");
  assert.match(nptel.note, /certification examination has a fee/);
  const competitions = categories.find((category) => category.id === "competitions");
  assert.match(competitions.sources[0].note, /Prior written permission/);
});
