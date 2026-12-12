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
const sanitize = loadTypeScriptModule(modulePath("./sanitize.ts"));
const filterResults = loadTypeScriptModule(modulePath("./filter-normalized-jobs.ts"), {
  "./http": http,
});
const jobicy = loadTypeScriptModule(modulePath("./adapters/jobicy.ts"), {
  "../http": http,
  "../filter-normalized-jobs": filterResults,
  "../sanitize": sanitize,
});
const himalayas = loadTypeScriptModule(modulePath("./adapters/himalayas.ts"), {
  "../http": http,
  "../filter-normalized-jobs": filterResults,
  "../sanitize": sanitize,
});
const jobsforce = loadTypeScriptModule(modulePath("./adapters/jobsforce.ts"), {
  "../http": http,
  "../sanitize": sanitize,
});

const futureExpiry = Math.floor(Date.now() / 1000) + 60_000;
const expiredExpiry = Math.floor(Date.now() / 1000) - 60_000;
const jobicyListing = {
  id: 901,
  url: "https://jobicy.com/jobs/901-engineer?src=feed",
  jobTitle: "Engineer",
  companyName: "Example Co",
  jobDescription: "<p>Build <b>reliable</b> systems</p>",
  jobExcerpt: "Build reliable systems",
  jobGeo: "India",
  jobType: ["Full-Time"],
  jobIndustry: ["Engineering"],
  pubDate: "2026-12-01T10:00:00Z",
  expiryDate: "2026-12-30T10:00:00Z",
};
const himalayasListing = {
  title: "Remote Engineer",
  companyName: "Example Co",
  guid: "https://himalayas.app/companies/example/jobs/remote-engineer",
  applicationLink: "https://apply.example/jobs/1?utm_source=himalayas",
  excerpt: "Build remote systems",
  description: "<p>Distributed work</p>",
  locationRestrictions: ["India"],
  timezoneRestrictions: [5.5],
  employmentType: "Full Time",
  seniority: ["Entry-level"],
  pubDate: Math.floor(Date.now() / 1000) - 60,
  expiryDate: futureExpiry,
};

function jsonResponse(payload, status = 200, headers = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

test("sanitizes HTML and removes script/style content", () => {
  const result = sanitize.sanitizeExternalText('<p>Hello <strong>world</strong></p><script>alert(1)</script>');
  assert.ok(result.includes("Hello world"));
  assert.ok(!result.includes("alert"));
  assert.ok(!result.includes("<"));
  assert.equal(sanitize.sanitizeExternalText(null), null);
});

test("normalizes Jobicy data without inventing optional values and keeps its Apply URL", () => {
  const normalized = jobicy.normalizeJobicy(jobicyListing);
  assert.equal(normalized.externalId, "901");
  assert.equal(normalized.sourceUrl, jobicyListing.url);
  assert.equal(normalized.applicationUrl, jobicyListing.url);
  assert.equal(normalized.salaryMin, null);
  assert.equal(normalized.salaryCurrency, null);
  assert.equal(normalized.description, "Build reliable systems");
  assert.equal(normalized.publishedAt, "2026-12-01T10:00:00.000Z");
  assert.equal(normalized.expiresAt, "2026-12-30T10:00:00.000Z");
  assert.equal(normalized.sourceStatus, "active");
  assert.equal(normalized.attributionText, "Source: Jobicy - original listing");
});

test("Jobicy search drops malformed and expired duplicate records", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async () => jsonResponse({
    jobCount: 3,
    hasMore: false,
    jobs: [
      jobicyListing,
      jobicyListing,
      { ...jobicyListing, id: 902, url: "https://jobicy.com/jobs/902", jobExpiresAt: expiredExpiry },
      { jobTitle: "Malformed" },
    ],
  });
  const result = await new jobicy.JobicyAdapter().search({});
  assert.equal(result.jobs.length, 1);
  assert.equal(result.jobs[0].externalId, "901");
  assert.equal(result.skippedCount, 2);
  assert.equal(result.failedCount, 1);
  assert.deepEqual(result.failedReasons, { missing_external_id: 1 });
});

test("normalizes Himalayas eligibility and preserves applicationLink unchanged", () => {
  const normalized = himalayas.normalizeHimalayas(himalayasListing);
  assert.equal(normalized.applicationUrl, himalayasListing.applicationLink);
  assert.equal(normalized.sourceUrl, himalayasListing.guid);
  assert.equal(normalized.remoteEligibility, "India eligibility permitted by source restrictions");
  assert.deepEqual(normalized.timezoneRestrictions, [5.5]);
  assert.match(normalized.attributionText, /Himalayas/);
  assert.equal(himalayas.normalizeHimalayas({}).salaryMin, null);
});

test("Himalayas search uses documented snake_case filters and advances page pagination", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  let requestUrl;
  globalThis.fetch = async (input) => {
    requestUrl = new URL(String(input));
    return jsonResponse({ totalCount: 45, jobs: [himalayasListing] });
  };
  const result = await new himalayas.HimalayasAdapter().search({
    keyword: "engineer",
    country: "India",
    employmentType: "Full Time",
    experienceLevel: "Entry-level",
    cursor: "2",
    limit: 20,
  });
  assert.equal(requestUrl.searchParams.get("employment_type"), "Full Time");
  assert.equal(requestUrl.searchParams.get("seniority"), "Entry-level");
  assert.equal(requestUrl.searchParams.get("page"), "2");
  assert.equal(requestUrl.searchParams.has("employmentType"), false);
  assert.equal(result.nextCursor, "3");
  assert.equal(result.hasMore, true);
});

test("Himalayas rejects expired listings and malformed provider response shapes", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async () => jsonResponse({
    totalCount: 1,
    jobs: [{ ...himalayasListing, expiryDate: expiredExpiry }],
  });
  const result = await new himalayas.HimalayasAdapter().search({});
  assert.deepEqual(result.jobs, []);
  globalThis.fetch = async () => jsonResponse({ jobs: "unexpected" });
  await assert.rejects(() => new himalayas.HimalayasAdapter().search({}), { status: 502 });
});

test("Himalayas classifies malformed dates and unsafe or missing application URLs without accepting them", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async () => jsonResponse({
    jobs: [
      { ...himalayasListing, applicationLink: "javascript:alert(1)" },
      { ...himalayasListing, expiryDate: "not-a-date" },
      { ...himalayasListing, applicationLink: undefined },
    ],
  });

  const result = await new himalayas.HimalayasAdapter().search({});
  assert.equal(result.jobs.length, 0);
  assert.equal(result.failedCount, 3);
  assert.deepEqual(result.failedReasons, {
    unsafe_application_url: 2,
    invalid_expiry_date: 1,
  });
});

test("Himalayas browse sends cursor unchanged and deduplicates duplicate GUIDs", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  let requestUrl;
  globalThis.fetch = async (input) => {
    requestUrl = new URL(String(input));
    return jsonResponse({
      nextCursor: "opaque-next",
      totalCount: 2,
      jobs: [himalayasListing, himalayasListing],
    });
  };
  const result = await new himalayas.HimalayasAdapter().search({ cursor: "opaque-current" });
  assert.equal(requestUrl.pathname, "/jobs/api");
  assert.equal(requestUrl.searchParams.get("cursor"), "opaque-current");
  assert.equal(result.nextCursor, "opaque-next");
  assert.equal(result.jobs.length, 1);
});

test("provider HTTP errors preserve status and Retry-After; invalid JSON is a safe 503", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async () => jsonResponse({ error: "limited" }, 429, { "retry-after": "7" });
  await assert.rejects(
    () => http.fetchProviderJson("https://provider.test/jobs"),
    (error) => error.status === 429 && error.retryAfterSeconds === 7 && !error.message.includes("limited")
  );
  globalThis.fetch = async () => new Response("{bad", { status: 200 });
  await assert.rejects(
    () => http.fetchProviderJson("https://provider.test/jobs"),
    (error) => error.status === 503 && !error.message.includes("bad")
  );
});

test("provider timeouts are surfaced as a sanitized 503", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async (_url, init) => new Promise((_resolve, reject) => {
    init.signal.addEventListener("abort", () => reject(new Error("aborted")));
  });
  await assert.rejects(
    () => http.fetchProviderJson("https://provider.test/jobs", {}, 5),
    (error) => error.status === 503 && !error.message.includes("aborted")
  );
});

test("Jobicy checks the batch status endpoint before fetching details", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  const requests = [];
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    requests.push(url);
    if (url.pathname.endsWith("/status")) return jsonResponse({ jobs: [{ id: 901, status: "closed" }] });
    throw new Error("closed jobs must not be fetched");
  };
  const result = await new jobicy.JobicyAdapter().getJobDetails("901");
  assert.equal(result, null);
  assert.equal(requests.length, 1);
  assert.match(requests[0].pathname, /status$/);
});

test("JobsForce normalization does not expose confidential client names", () => {
  const normalized = jobsforce.normalizeJobsForce({
    id: "agency-role",
    title: "Analyst",
    hiring: { type: "agency", name: "JobsForce India", employer: "confidential" },
    url: "https://jobsforceindia.com/jobs/agency-role",
    apply_url: "https://jobsforceindia.com/apply/agency-role",
  });
  assert.equal(normalized.companyName, null);
  assert.equal(normalized.companyDisplayType, "agency_confidential");
  assert.equal(normalized.sourceUrl, "https://jobsforceindia.com/jobs/agency-role");
  assert.equal(normalized.applicationUrl, "https://jobsforceindia.com/apply/agency-role");
});

test("JobsForce stays hard-disabled even when the legacy enable flag is set", async (t) => {
  const originalFetch = globalThis.fetch;
  const originalFlag = process.env.JOBSFORCE_ENABLED;
  t.after(() => {
    globalThis.fetch = originalFetch;
    if (originalFlag === undefined) delete process.env.JOBSFORCE_ENABLED;
    else process.env.JOBSFORCE_ENABLED = originalFlag;
  });
  process.env.JOBSFORCE_ENABLED = "true";
  globalThis.fetch = async () => { throw new Error("disabled provider must not be called"); };
  const adapter = new jobsforce.JobsForceAdapter();
  assert.equal(adapter.enabled(), false);
  const result = await adapter.search({});
  assert.equal(result.providerStatuses.jobsforce_india, "disabled");
  assert.deepEqual(result.jobs, []);
  assert.equal(await adapter.getJobDetails("any-id"), null);
  assert.equal(await adapter.healthCheck(), false);
});
