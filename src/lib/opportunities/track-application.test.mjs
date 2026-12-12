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

const http = loadTypeScriptModule(modulePath("./http.ts"));
const tracking = loadTypeScriptModule(modulePath("./track-application.ts"), { "./http": http });

function job(changes = {}) {
  return {
    provider: "jobicy",
    externalId: "1",
    title: "  Software   Engineer ",
    companyName: " Example Co ",
    companyDisplayType: "employer",
    description: "<p>Build reliable systems</p>",
    summary: null,
    location: "Remote",
    country: "India",
    remoteEligibility: "Remote worldwide",
    employmentType: "Full Time",
    experienceLevel: null,
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: null,
    salaryPeriod: null,
    skills: [],
    category: null,
    publishedAt: null,
    expiresAt: null,
    sourceUrl: "https://jobicy.com/jobs/1",
    applicationUrl: "https://jobicy.com/jobs/1",
    attributionText: "Source: Jobicy - original listing",
    lastVerifiedAt: new Date().toISOString(),
    sourceStatus: "active",
    ...changes,
  };
}

test("maps provider employment types onto the tracker enum", () => {
  assert.equal(tracking.mapTrackedEmploymentType("Full Time"), "Full-time");
  assert.equal(tracking.mapTrackedEmploymentType("Part-time"), "Part-time");
  assert.equal(tracking.mapTrackedEmploymentType("Internship"), "Internship");
  assert.equal(tracking.mapTrackedEmploymentType("Apprenticeship"), "Apprenticeship");
  assert.equal(tracking.mapTrackedEmploymentType("Contractor"), "Other");
  assert.equal(tracking.mapTrackedEmploymentType(""), null);
  assert.equal(tracking.mapTrackedEmploymentType(null), null);
});

test("maps remote, hybrid and on-site signals", () => {
  assert.equal(tracking.mapTrackedWorkArrangement(job({ location: "Remote", remoteEligibility: "Worldwide" })), "Remote");
  assert.equal(tracking.mapTrackedWorkArrangement(job({ location: "Hybrid - Pune" })), "Hybrid");
  assert.equal(tracking.mapTrackedWorkArrangement(job({ location: "On-site", remoteEligibility: null })), "On-site");
  assert.equal(tracking.mapTrackedWorkArrangement(job({ location: null, remoteEligibility: null })), "Not specified");
});

test("builds a saved application draft with sanitized bounded fields", () => {
  const draft = tracking.buildTrackedApplicationDraft(job({
    description: "x".repeat(20_000),
    location: "L".repeat(500),
  }));
  assert.equal(draft.companyName, "Example Co");
  assert.equal(draft.roleTitle, "Software Engineer");
  assert.equal(draft.opportunityUrl, "https://jobicy.com/jobs/1");
  assert.equal(draft.jobDescription.length, 12_000);
  assert.equal(draft.location.length, 200);
  assert.equal(draft.workArrangement, "Remote");
  assert.equal(draft.employmentType, "Full-time");
  assert.equal(draft.applicationStatus, "saved");
});

test("uses safe fallbacks for missing employers, confidential agencies and empty titles", () => {
  assert.equal(
    tracking.buildTrackedApplicationDraft(job({ companyName: null })).companyName,
    "Employer not provided"
  );
  assert.equal(
    tracking.buildTrackedApplicationDraft(job({ companyName: null, companyDisplayType: "agency_confidential" })).companyName,
    "Confidential employer"
  );
  assert.equal(tracking.buildTrackedApplicationDraft(job({ title: "   " })).roleTitle, "Untitled role");
});

test("drops unsafe or credential-bearing opportunity URLs and falls back to the summary", () => {
  assert.equal(tracking.buildTrackedApplicationDraft(job({ sourceUrl: "javascript:alert(1)" })).opportunityUrl, null);
  assert.equal(
    tracking.buildTrackedApplicationDraft(job({ sourceUrl: "https://user:secret@jobicy.com/jobs/1" })).opportunityUrl,
    null
  );
  assert.equal(
    tracking.buildTrackedApplicationDraft(job({ description: null, summary: "Short summary" })).jobDescription,
    "Short summary"
  );
  assert.equal(
    tracking.buildTrackedApplicationDraft(job({ description: null, summary: null })).jobDescription,
    null
  );
});
