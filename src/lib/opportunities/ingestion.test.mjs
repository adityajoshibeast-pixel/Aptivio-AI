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

class FakeQuery {
  constructor(database, table) {
    this.database = database;
    this.table = table;
    this.action = null;
    this.payload = null;
    this.filters = [];
    this.maximum = null;
    this.ascending = true;
    this.sortField = null;
  }

  select() {
    if (!this.action) this.action = "select";
    return this;
  }

  insert(value) {
    this.action = "insert";
    this.payload = value;
    return this;
  }

  update(value) {
    this.action = "update";
    this.payload = value;
    return this;
  }

  upsert(value) {
    this.action = "upsert";
    this.payload = value;
    return this;
  }

  eq(field, value) {
    this.filters.push((row) => row[field] === value);
    return this;
  }

  in(field, values) {
    this.filters.push((row) => values.includes(row[field]));
    return this;
  }

  lt(field, value) {
    this.filters.push((row) => row[field] < value);
    return this;
  }

  order(field, options = {}) {
    this.sortField = field;
    this.ascending = options.ascending !== false;
    return this;
  }

  limit(value) {
    this.maximum = value;
    return this;
  }

  async single() {
    const result = await this.execute();
    return { data: result.data?.[0] ?? null, error: result.error };
  }

  async maybeSingle() {
    const result = await this.execute();
    return { data: result.data?.[0] ?? null, error: result.error };
  }

  then(resolve, reject) {
    return this.execute().then(resolve, reject);
  }

  async execute() {
    const rows = this.database.tables[this.table];
    if (!rows) return { data: null, error: { message: "unknown table" } };
    if (this.action === "insert") {
      this.database.writeCount += 1;
      const inserted = (Array.isArray(this.payload) ? this.payload : [this.payload]).map((row) => ({
        ...row,
        id: row.id || `run-${++this.database.runId}`,
      }));
      rows.push(...inserted);
      return { data: inserted, error: null };
    }
    if (this.action === "upsert") {
      this.database.writeCount += 1;
      this.database.upsertBatchSizes.push(this.payload.length);
      const upserted = [];
      for (const payloadRow of this.payload) {
        const existing = rows.find((row) =>
          row.source_id === payloadRow.source_id && row.external_id === payloadRow.external_id
        );
        if (existing) Object.assign(existing, payloadRow);
        else rows.push({ ...payloadRow, id: `opportunity-${rows.length + 1}` });
        upserted.push({ external_id: payloadRow.external_id });
      }
      return { data: upserted, error: null };
    }
    let matched = rows.filter((row) => this.filters.every((filter) => filter(row)));
    if (this.sortField) {
      matched = [...matched].sort((a, b) => {
        const comparison = String(a[this.sortField]).localeCompare(String(b[this.sortField]));
        return this.ascending ? comparison : -comparison;
      });
    }
    if (this.maximum !== null) matched = matched.slice(0, this.maximum);
    if (this.action === "update") {
      this.database.writeCount += 1;
      for (const row of matched) Object.assign(row, this.payload);
    }
    return { data: matched, error: null };
  }
}

class FakeDatabase {
  constructor(opportunities = []) {
    this.runId = 0;
    this.writeCount = 0;
    this.lockAvailable = true;
    this.lockAcquired = false;
    this.acquireError = false;
    this.releaseError = false;
    this.rpcCalls = [];
    this.upsertBatchSizes = [];
    this.tables = {
      opportunity_sources: ["jobicy", "himalayas"].map((id) => ({
        id,
        permission_status: "approved",
        ingestion_enabled: true,
      })),
      opportunity_ingestion_runs: [],
      opportunities: [...opportunities],
    };
  }

  from(table) {
    return new FakeQuery(this, table);
  }

  async rpc(name, args) {
    this.rpcCalls.push({ name, args });
    if (name === "try_acquire_opportunity_ingestion_lock") {
      if (this.acquireError) return { data: null, error: { message: "database unavailable" } };
      if (!this.lockAvailable) return { data: false, error: null };
      this.lockAcquired = true;
      this.writeCount += 1;
      return { data: true, error: null };
    }
    if (name === "release_opportunity_ingestion_lock") {
      if (this.releaseError) return { data: null, error: { message: "database unavailable" } };
      if (!this.lockAcquired) return { data: false, error: null };
      this.lockAcquired = false;
      this.writeCount += 1;
      return { data: true, error: null };
    }
    return { data: null, error: { message: "unknown RPC" } };
  }
}

const http = loadTypeScriptModule(modulePath("./http.ts"));
const sanitize = loadTypeScriptModule(modulePath("./sanitize.ts"));
const ingestion = loadTypeScriptModule(modulePath("./ingestion.ts"), {
  "../supabase/admin": { getSupabaseAdmin: () => { throw new Error("unexpected admin client"); } },
  "./adapters": { opportunityAdapters: { jobicy: {}, himalayas: {}, jobsforce: {} } },
  "./sanitize": sanitize,
  "./http": http,
});

const fixedNow = new Date("2026-03-01T12:00:00.000Z");

function listing(provider, externalId, changes = {}) {
  const isJobicy = provider === "jobicy";
  const sourceUrl = isJobicy
    ? `https://jobicy.com/jobs/${externalId}`
    : `https://himalayas.app/jobs/${externalId}`;
  return {
    provider,
    externalId,
    title: "Software Engineer",
    companyName: "Example Co",
    companyDisplayType: "employer",
    description: "<p>Build reliable software</p>",
    summary: "Remote engineering role",
    location: "Remote",
    country: "India",
    remoteEligibility: "India",
    employmentType: "Full Time",
    experienceLevel: "Entry-level",
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: null,
    salaryPeriod: null,
    skills: ["TypeScript"],
    category: "Engineering",
    publishedAt: fixedNow.toISOString(),
    expiresAt: new Date(fixedNow.getTime() + 86_400_000).toISOString(),
    sourceUrl,
    applicationUrl: isJobicy ? sourceUrl : `https://apply.example/${externalId}`,
    attributionText: `Opportunity listed on ${isJobicy ? "Jobicy" : "Himalayas"}`,
    lastVerifiedAt: fixedNow.toISOString(),
    sourceStatus: "active",
    timezoneRestrictions: null,
    locationRestrictions: null,
    ...changes,
  };
}

function page(jobs, changes = {}) {
  return { provider: "jobicy", jobs, hasMore: false, nextCursor: null, total: jobs.length, ...changes };
}

function adapterFor(provider, search) {
  return {
    jobicy: { search: provider === "jobicy" ? search : async () => page([]) },
    himalayas: { search: provider === "himalayas" ? search : async () => page([]) },
  };
}

function run(database, adapters, options = {}) {
  return (async () => {
    const originalFlag = process.env.OPPORTUNITY_INGESTION_WRITE_ENABLED;
    if (options.dryRun !== true) process.env.OPPORTUNITY_INGESTION_WRITE_ENABLED = "true";
    try {
      return await ingestion.runOpportunityIngestion({
        supabase: database,
        adapters,
        dryRun: false,
        maxPages: 1,
        retryAttempts: 0,
        retryDelayMs: 0,
        pageDelayMs: 0,
        sleep: async () => {},
        now: () => fixedNow,
        ...options,
      });
    } finally {
      if (originalFlag === undefined) delete process.env.OPPORTUNITY_INGESTION_WRITE_ENABLED;
      else process.env.OPPORTUNITY_INGESTION_WRITE_ENABLED = originalFlag;
    }
  })();
}

test("ingests both providers and records accurate inserted/upserted run counts", async () => {
  const database = new FakeDatabase();
  const adapters = adapterFor("jobicy", async () => page([
    listing("jobicy", "j-1", { attributionText: "Source: Jobicy - original listing" }),
  ]));
  adapters.himalayas.search = async () => page([listing("himalayas", "h-1")]);
  const report = await run(database, adapters);

  assert.equal(report.providers.find((item) => item.provider === "jobicy").counts.inserted, 1);
  assert.equal(report.providers.find((item) => item.provider === "himalayas").counts.inserted, 1);
  assert.equal(database.tables.opportunities.length, 2);
  assert.equal(database.tables.opportunities[0].description, "Build reliable software");
  assert.equal(database.tables.opportunities[0].attribution_text, "Source: Jobicy - original listing");
  assert.equal(database.tables.opportunity_ingestion_runs.length, 2);
  assert.ok(database.tables.opportunity_ingestion_runs.every((item) =>
    item.status === "succeeded" && item.upserted_count === 1
  ));
});

test("upserts existing records and skips duplicate IDs in the same provider page", async () => {
  const existing = { ...listing("jobicy", "j-1"), source_id: "jobicy", external_id: "j-1", id: "existing" };
  const database = new FakeDatabase([existing]);
  const report = await run(database, adapterFor("jobicy", async () =>
    page([listing("jobicy", "j-1"), listing("jobicy", "j-1")])
  ));
  const result = report.providers.find((item) => item.provider === "jobicy");

  assert.equal(result.counts.updated, 1);
  assert.equal(result.counts.skipped, 1);
  assert.equal(database.tables.opportunities.length, 1);
  assert.equal(database.tables.opportunity_ingestion_runs.find((item) => item.source_id === "jobicy").upserted_count, 1);
});

test("rejects malformed listings and safely skips expired opportunities", async () => {
  const database = new FakeDatabase();
  const report = await run(database, adapterFor("jobicy", async () => page([
    listing("jobicy", "expired", {
      sourceStatus: "expired",
      expiresAt: new Date(fixedNow.getTime() - 1_000).toISOString(),
    }),
    listing("jobicy", "unsafe", { applicationUrl: "javascript:alert(1)" }),
    { ...listing("jobicy", "malformed"), title: "" },
  ])));
  const result = report.providers.find((item) => item.provider === "jobicy");
  const runRecord = database.tables.opportunity_ingestion_runs.find((item) => item.source_id === "jobicy");

  assert.equal(database.tables.opportunities.length, 0);
  assert.equal(result.counts.skipped, 1);
  assert.equal(result.counts.failed, 2);
  assert.equal(result.status, "partial");
  assert.equal(runRecord.status, "partial");
  assert.equal(runRecord.closed_count, 0);
});

test("malformed provider response is recorded as a failed run without blocking the other provider", async () => {
  const database = new FakeDatabase();
  const adapters = adapterFor("jobicy", async () => ({ jobs: "not-an-array" }));
  adapters.himalayas.search = async () => page([listing("himalayas", "h-1")]);
  const report = await run(database, adapters);

  assert.equal(report.providers.find((item) => item.provider === "jobicy").status, "failed");
  assert.equal(report.providers.find((item) => item.provider === "himalayas").status, "succeeded");
  assert.ok(database.tables.opportunity_ingestion_runs.some((item) =>
    item.source_id === "jobicy" && item.status === "failed"
  ));
  assert.equal(database.tables.opportunities.length, 1);
});

test("retries transient provider timeouts while the other provider continues independently", async () => {
  const database = new FakeDatabase();
  let attempts = 0;
  const adapters = adapterFor("jobicy", async () => {
    attempts += 1;
    const error = new Error("timeout");
    error.status = 503;
    throw error;
  });
  adapters.himalayas.search = async () => page([listing("himalayas", "h-1")]);
  const report = await run(database, adapters, {
    retryAttempts: 1,
    sleep: async () => {},
  });

  assert.equal(attempts, 2);
  assert.equal(report.providers.find((item) => item.provider === "jobicy").status, "failed");
  assert.equal(report.providers.find((item) => item.provider === "himalayas").status, "succeeded");
  assert.ok(database.tables.opportunity_ingestion_runs.some((item) =>
    item.source_id === "jobicy" && item.status === "failed"
  ));
});

test("write execution is denied unless explicitly enabled and JobsForce is never selected", async () => {
  const originalFlag = process.env.OPPORTUNITY_INGESTION_WRITE_ENABLED;
  const originalJobsForceFlag = process.env.JOBSFORCE_ENABLED;
  delete process.env.OPPORTUNITY_INGESTION_WRITE_ENABLED;
  process.env.JOBSFORCE_ENABLED = "false";
  const database = new FakeDatabase();
  try {
    await assert.rejects(() => ingestion.runOpportunityIngestion({
      supabase: database,
      adapters: adapterFor("jobicy", async () => page([])),
      dryRun: false,
    }),
      /Write execution is disabled/);
    assert.equal(database.writeCount, 0);
    assert.equal(database.tables.opportunity_ingestion_runs.length, 0);
    assert.equal(process.env.JOBSFORCE_ENABLED, "false");
    const report = await run(database, adapterFor("jobicy", async () => page([])), { dryRun: true });
    assert.deepEqual(report.providers.map((item) => item.provider), ["jobicy", "himalayas"]);
  } finally {
    if (originalFlag === undefined) delete process.env.OPPORTUNITY_INGESTION_WRITE_ENABLED;
    else process.env.OPPORTUNITY_INGESTION_WRITE_ENABLED = originalFlag;
    if (originalJobsForceFlag === undefined) delete process.env.JOBSFORCE_ENABLED;
    else process.env.JOBSFORCE_ENABLED = originalJobsForceFlag;
  }
});

test("prevents concurrent execution within the same process", async () => {
  const database = new FakeDatabase();
  let notifyStarted;
  let release;
  const started = new Promise((resolve) => { notifyStarted = resolve; });
  const blocked = new Promise((resolve) => { release = resolve; });
  const adapters = adapterFor("jobicy", async () => {
    notifyStarted();
    await blocked;
    return page([]);
  });
  const firstRun = run(database, adapters);
  await started;
  const secondRun = await run(database, adapters);
  assert.equal(secondRun.locked, true);
  release();
  const firstReport = await firstRun;
  assert.equal(firstReport.locked, false);
});

test("dry runs only read records and mark planned counts in the report", async () => {
  const database = new FakeDatabase();
  const report = await run(database, adapterFor("jobicy", async () => page([
    listing("jobicy", "dry-run"),
  ])), { dryRun: true });

  assert.equal(report.dryRun, true);
  assert.equal(report.providers.find((item) => item.provider === "jobicy").counts.inserted, 1);
  assert.equal(database.writeCount, 0);
  assert.deepEqual(database.rpcCalls, []);
  assert.equal(database.tables.opportunities.length, 0);
  assert.equal(database.tables.opportunity_ingestion_runs.length, 0);
});

test("pending and disabled sources cause zero database writes, including stale-run cleanup", async () => {
  for (const sourceState of [
    { permission_status: "pending", ingestion_enabled: true },
    { permission_status: "approved", ingestion_enabled: false },
  ]) {
    const database = new FakeDatabase();
    for (const source of database.tables.opportunity_sources) Object.assign(source, sourceState);
    database.tables.opportunity_ingestion_runs.push({
      id: "stale-run",
      source_id: "jobicy",
      started_at: new Date(fixedNow.getTime() - 3_600_001).toISOString(),
      status: "running",
      error_summary: null,
    });
    const adapter = async () => {
      throw new Error("disabled sources must not fetch");
    };
    const report = await run(database, adapterFor("jobicy", adapter));

    assert.equal(database.writeCount, 0);
    assert.deepEqual(database.rpcCalls, []);
    assert.ok(report.providers.every((item) => item.status === "disabled"));
    assert.equal(database.tables.opportunity_ingestion_runs[0].status, "running");
  }
});

test("approved and enabled sources proceed with the valid write opt-in", async () => {
  const database = new FakeDatabase();
  const report = await run(database, adapterFor("jobicy", async () =>
    page([listing("jobicy", "approved-write")])
  ));

  assert.ok(report.providers.every((item) => item.status === "succeeded"));
  assert.equal(database.tables.opportunities.length, 1);
  assert.ok(database.writeCount > 0);
  assert.deepEqual(database.rpcCalls.map((call) => call.name), [
    "try_acquire_opportunity_ingestion_lock",
    "release_opportunity_ingestion_lock",
  ]);
  assert.match(database.rpcCalls[0].args.p_owner_token, /^[0-9a-f-]{36}$/i);
  assert.equal(
    database.rpcCalls[0].args.p_owner_token,
    database.rpcCalls[1].args.p_owner_token
  );
});

test("a cross-host lock conflict prevents provider execution and ingestion writes", async () => {
  const database = new FakeDatabase();
  database.lockAvailable = false;
  let fetchCount = 0;
  const report = await run(database, adapterFor("jobicy", async () => {
    fetchCount += 1;
    return page([]);
  }));

  assert.equal(report.locked, true);
  assert.equal(fetchCount, 0);
  assert.equal(database.writeCount, 0);
  assert.equal(database.tables.opportunity_ingestion_runs.length, 0);
  assert.deepEqual(database.rpcCalls.map((call) => call.name), [
    "try_acquire_opportunity_ingestion_lock",
  ]);
});

test("does not start ingestion or release after the acquire RPC returns an error", async () => {
  const database = new FakeDatabase();
  database.acquireError = true;
  let providerCalls = 0;

  await assert.rejects(
    () => run(database, adapterFor("jobicy", async () => {
      providerCalls += 1;
      return page([]);
    })),
    { message: "Could not acquire the cross-host ingestion lock." }
  );

  assert.equal(providerCalls, 0);
  assert.deepEqual(database.rpcCalls.map((call) => call.name), [
    "try_acquire_opportunity_ingestion_lock",
  ]);
  assert.equal(database.writeCount, 0);
  assert.equal(database.tables.opportunity_ingestion_runs.length, 0);
  assert.equal(database.lockAcquired, false);
});

test("releases the acquired lock with the same token after provider ingestion fails", async () => {
  const database = new FakeDatabase();
  const report = await run(database, adapterFor("jobicy", async () => {
    throw new Error("provider-specific internal detail");
  }));
  const jobicyResult = report.providers.find((item) => item.provider === "jobicy");

  assert.equal(jobicyResult.status, "failed");
  assert.equal(jobicyResult.error, "Provider request failed.");
  assert.deepEqual(database.rpcCalls.map((call) => call.name), [
    "try_acquire_opportunity_ingestion_lock",
    "release_opportunity_ingestion_lock",
  ]);
  assert.equal(
    database.rpcCalls[0].args.p_owner_token,
    database.rpcCalls[1].args.p_owner_token
  );
  assert.equal(database.lockAcquired, false);
});

test("surfaces an error when the release RPC fails", async () => {
  const database = new FakeDatabase();
  database.releaseError = true;

  await assert.rejects(
    () => run(database, adapterFor("jobicy", async () => page([]))),
    { message: "Could not release the cross-host ingestion lock." }
  );

  assert.deepEqual(database.rpcCalls.map((call) => call.name), [
    "try_acquire_opportunity_ingestion_lock",
    "release_opportunity_ingestion_lock",
  ]);
  assert.equal(
    database.rpcCalls[0].args.p_owner_token,
    database.rpcCalls[1].args.p_owner_token
  );
  assert.equal(database.lockAcquired, true);
});

test("marks stale running executions as interrupted and failed", async () => {
  const staleRun = {
    id: "stale-run",
    source_id: "jobicy",
    started_at: new Date(fixedNow.getTime() - 3_600_001).toISOString(),
    status: "running",
    error_summary: null,
  };
  const database = new FakeDatabase();
  database.tables.opportunity_ingestion_runs.push(staleRun);
  await run(database, adapterFor("jobicy", async () => page([])));

  assert.equal(staleRun.status, "failed");
  assert.equal(staleRun.completed_at, fixedNow.toISOString());
  assert.match(staleRun.error_summary, /"interrupted":true/);
});

test("caps each provider at ten pages and reports Jobicy and Himalayas continuations", async () => {
  const database = new FakeDatabase();
  let jobicyCalls = 0;
  let himalayasCalls = 0;
  const adapters = adapterFor("jobicy", async (params) => {
    jobicyCalls += 1;
    assert.equal(params.limit, 100);
    return page(Array.from({ length: 100 }, (_, index) =>
      listing("jobicy", `j-${jobicyCalls}-${index}`)
    ), { hasMore: true, nextCursor: `jobicy-${jobicyCalls}` });
  });
  adapters.himalayas.search = async (params) => {
    himalayasCalls += 1;
    assert.equal(params.limit, 20);
    return page(Array.from({ length: 20 }, (_, index) =>
      listing("himalayas", `h-${himalayasCalls}-${index}`)
    ), { hasMore: true, nextCursor: `himalayas-${himalayasCalls}` });
  };
  const report = await run(database, adapters, { maxPages: 10 });
  const jobicyResult = report.providers.find((item) => item.provider === "jobicy");
  const himalayasResult = report.providers.find((item) => item.provider === "himalayas");

  assert.equal(jobicyCalls, 10);
  assert.equal(jobicyResult.counts.fetched, 1_000);
  assert.equal(jobicyResult.counts.inserted, 1_000);
  assert.equal(jobicyResult.counts.pages, 10);
  assert.equal(jobicyResult.nextCursor, "jobicy-10");
  assert.equal(himalayasCalls, 10);
  assert.equal(himalayasResult.counts.fetched, 200);
  assert.equal(himalayasResult.counts.inserted, 200);
  assert.equal(himalayasResult.counts.pages, 10);
  assert.equal(himalayasResult.nextCursor, "himalayas-10");
  assert.match(ingestion.summarizeIngestionReport(report), /pages=10.*continuation=true/);
});

test("writes bounded upsert batches and resumes the saved provider cursor on the next run", async () => {
  const database = new FakeDatabase();
  const requestedCursors = [];
  const adapters = adapterFor("jobicy", async (params) => {
    requestedCursors.push(params.cursor);
    if (params.cursor === "jobicy-next") return page([listing("jobicy", "j-resumed")]);
    return page(Array.from({ length: 65 }, (_, index) =>
      listing("jobicy", `j-${index}`)
    ), { hasMore: true, nextCursor: "jobicy-next" });
  });

  const firstReport = await run(database, adapters, { maxPages: 1 });
  const firstResult = firstReport.providers.find((item) => item.provider === "jobicy");
  const firstRun = database.tables.opportunity_ingestion_runs.find((item) => item.source_id === "jobicy");

  assert.equal(firstResult.status, "partial");
  assert.equal(firstResult.counts.inserted, 65);
  assert.equal(firstResult.nextCursor, "jobicy-next");
  assert.deepEqual(database.upsertBatchSizes, [50, 15]);
  assert.equal(firstRun.status, "partial");
  assert.match(firstRun.error_summary, /"nextCursor":"jobicy-next"/);

  const secondReport = await run(database, adapters, { maxPages: 1 });
  const secondResult = secondReport.providers.find((item) => item.provider === "jobicy");

  assert.deepEqual(requestedCursors, [undefined, "jobicy-next"]);
  assert.equal(secondResult.status, "succeeded");
  assert.equal(secondResult.nextCursor, null);
  assert.equal(database.tables.opportunities.length, 66);
});

test("reports adapter rejection reasons in the run summary", async () => {
  const database = new FakeDatabase();
  const report = await run(database, adapterFor("himalayas", async () => page([
    listing("himalayas", "h-accepted"),
  ], {
    failedCount: 2,
    failedReasons: { unsafe_application_url: 2 },
  })));
  const result = report.providers.find((item) => item.provider === "himalayas");
  const runRecord = database.tables.opportunity_ingestion_runs.find((item) => item.source_id === "himalayas");

  assert.equal(result.counts.failed, 2);
  assert.deepEqual(result.counts.rejectedByReason, { unsafe_application_url: 2 });
  assert.match(ingestion.summarizeIngestionReport(report), /rejectionReasons=unsafe_application_url:2/);
  assert.match(runRecord.error_summary, /"unsafe_application_url":2/);
});
