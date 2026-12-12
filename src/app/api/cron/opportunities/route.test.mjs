import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";

const routePath = fileURLToPath(new URL("./route.ts", import.meta.url));

function loadRoute(runOpportunityIngestion) {
  const compiled = ts.transpileModule(readFileSync(routePath, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const loadedModule = { exports: {} };
  const defaultRequire = createRequire(routePath);
  const mocks = {
    "next/server": {
      NextResponse: {
        json: (body, options = {}) => ({ body, status: options.status ?? 200 }),
      },
    },
    "@/lib/opportunities/ingestion": { runOpportunityIngestion },
  };
  const mockRequire = (name) => Object.hasOwn(mocks, name) ? mocks[name] : defaultRequire(name);
  new Function("require", "module", "exports", compiled)(mockRequire, loadedModule, loadedModule.exports);
  return loadedModule.exports;
}

function providerResult(provider, changes = {}) {
  return {
    provider,
    status: "succeeded",
    counts: {
      fetched: 0,
      inserted: 0,
      updated: 0,
      skipped: 0,
      failed: 0,
      rejectedByReason: {},
      closed: 0,
      pages: 0,
    },
    error: null,
    nextCursor: null,
    ...changes,
  };
}

function request(secret) {
  return new Request("https://example.test/api/cron/opportunities", {
    headers: secret ? { authorization: `Bearer ${secret}` } : {},
  });
}

const originalCronSecret = process.env.CRON_SECRET;
const originalWriteFlag = process.env.OPPORTUNITY_INGESTION_WRITE_ENABLED;

test.after(() => {
  if (originalCronSecret === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = originalCronSecret;
  if (originalWriteFlag === undefined) delete process.env.OPPORTUNITY_INGESTION_WRITE_ENABLED;
  else process.env.OPPORTUNITY_INGESTION_WRITE_ENABLED = originalWriteFlag;
});

test("rejects unauthorized and unconfigured cron requests without invoking ingestion", async () => {
  let calls = 0;
  const { GET } = loadRoute(async () => { calls += 1; });

  process.env.CRON_SECRET = "a-long-random-secret";
  const unauthorized = await GET(request("wrong-secret"));
  assert.equal(unauthorized.status, 401);
  assert.deepEqual(unauthorized.body, { error: "Unauthorized." });

  delete process.env.CRON_SECRET;
  const unconfigured = await GET(request("a-long-random-secret"));
  assert.equal(unconfigured.status, 503);
  assert.equal(calls, 0);
});

test("authorizes the cron request and invokes one dry-run batch by default", async () => {
  let receivedOptions;
  const { GET } = loadRoute(async (options) => {
    receivedOptions = options;
    return {
      locked: false,
      dryRun: true,
      providers: [providerResult("jobicy"), providerResult("himalayas")],
    };
  });
  process.env.CRON_SECRET = "a-long-random-secret";
  delete process.env.OPPORTUNITY_INGESTION_WRITE_ENABLED;

  const response = await GET(request("a-long-random-secret"));

  assert.equal(response.status, 200);
  assert.deepEqual(receivedOptions, {
    dryRun: true,
    maxPages: 1,
    retryAttempts: 1,
    retryDelayMs: 500,
    pageDelayMs: 0,
  });
  assert.equal(response.body.dryRun, true);
});

test("reports a shared-lock conflict without starting a second batch", async () => {
  const { GET } = loadRoute(async () => ({
    locked: true,
    dryRun: false,
    providers: [],
  }));
  process.env.CRON_SECRET = "a-long-random-secret";
  process.env.OPPORTUNITY_INGESTION_WRITE_ENABLED = "true";

  const response = await GET(request("a-long-random-secret"));

  assert.equal(response.status, 409);
  assert.deepEqual(response.body, { error: "An opportunity ingestion run is already active." });
});

test("returns a continuation after one bounded partial batch", async () => {
  const { GET } = loadRoute(async (options) => {
    assert.equal(options.maxPages, 1);
    return {
      locked: false,
      dryRun: false,
      providers: [
        providerResult("jobicy", {
          status: "partial",
          counts: { ...providerResult("jobicy").counts, fetched: 100, inserted: 100, pages: 1 },
          nextCursor: "opaque-next-page",
        }),
        providerResult("himalayas"),
      ],
    };
  });
  process.env.CRON_SECRET = "a-long-random-secret";
  process.env.OPPORTUNITY_INGESTION_WRITE_ENABLED = "true";

  const response = await GET(request("a-long-random-secret"));

  assert.equal(response.status, 200);
  assert.equal(response.body.providers[0].status, "partial");
  assert.equal(response.body.providers[0].hasContinuation, true);
  assert.equal("nextCursor" in response.body.providers[0], false);
});

test("surfaces provider and worker failures as unsuccessful cron responses", async () => {
  const providerFailure = loadRoute(async () => ({
    locked: false,
    dryRun: false,
    providers: [providerResult("jobicy", {
      status: "partial",
      counts: { ...providerResult("jobicy").counts, failed: 1 },
    })],
  }));
  const workerFailure = loadRoute(async () => { throw new Error("sensitive internal details"); });
  process.env.CRON_SECRET = "a-long-random-secret";
  process.env.OPPORTUNITY_INGESTION_WRITE_ENABLED = "true";

  const providerResponse = await providerFailure.GET(request("a-long-random-secret"));
  const workerResponse = await workerFailure.GET(request("a-long-random-secret"));

  assert.equal(providerResponse.status, 502);
  assert.equal(workerResponse.status, 500);
  assert.deepEqual(workerResponse.body, { error: "Opportunity ingestion failed." });
  assert.equal(JSON.stringify(workerResponse.body).includes("sensitive"), false);
});
