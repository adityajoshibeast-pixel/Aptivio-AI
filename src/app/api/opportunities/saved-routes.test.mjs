import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";

function loadTypeScriptModule(path, mocks = {}) {
  const compiled = ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const loadedModule = { exports: {} };
  const defaultRequire = createRequire(path);
  const mockRequire = (name) => Object.hasOwn(mocks, name) ? mocks[name] : defaultRequire(name);
  new Function("require", "module", "exports", compiled)(
    mockRequire,
    loadedModule,
    loadedModule.exports
  );
  return loadedModule.exports;
}

class FakeDatabase {
  constructor(opportunities = []) {
    this.opportunities = opportunities;
    this.saved_opportunities = [];
  }

  from(table) {
    return new FakeQuery(this, table);
  }
}

class FakeQuery {
  constructor(database, table) {
    this.database = database;
    this.table = table;
    this.action = "select";
    this.filters = [];
    this.payload = null;
    this.sort = null;
    this.rangeValue = null;
    this.countRequested = false;
  }

  select(_columns, options = {}) {
    this.countRequested = options.count === "exact";
    return this;
  }
  eq(field, value) { this.filters.push({ kind: "eq", field, value }); return this; }
  in(field, values) { this.filters.push({ kind: "in", field, values }); return this; }
  order(field, options = {}) { this.sort = { field, ascending: options.ascending !== false }; return this; }
  range(start, end) { this.rangeValue = [start, end]; return this; }
  upsert(payload, options) { this.action = "upsert"; this.payload = payload; this.conflict = options?.onConflict; return this; }
  delete() { this.action = "delete"; return this; }

  tableRows() {
    return this.database[this.table];
  }

  matches(row) {
    return this.filters.every((filter) => filter.kind === "eq"
      ? row[filter.field] === filter.value
      : filter.values.includes(row[filter.field]));
  }

  async execute() {
    const rows = this.tableRows();
    if (!rows) return { data: null, error: { code: "42P01" }, count: null };

    if (this.action === "upsert") {
      const current = rows.find((row) =>
        row.user_id === this.payload.user_id &&
        row.opportunity_id === this.payload.opportunity_id
      );
      if (current) Object.assign(current, this.payload, { updated_at: new Date().toISOString() });
      else rows.push({
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
        ...this.payload,
      });
      return { data: null, error: null, count: null };
    }

    if (this.action === "delete") {
      const removed = rows.filter((row) => this.matches(row));
      this.database[this.table] = rows.filter((row) => !this.matches(row));
      return { data: removed, error: null, count: null };
    }

    let matched = rows.filter((row) => this.matches(row));
    const count = this.countRequested ? matched.length : null;
    if (this.sort) {
      matched = [...matched].sort((a, b) => {
        const order = String(a[this.sort.field]).localeCompare(String(b[this.sort.field]));
        return this.sort.ascending ? order : -order;
      });
    }
    if (this.rangeValue) matched = matched.slice(this.rangeValue[0], this.rangeValue[1] + 1);
    return { data: matched, error: null, count };
  }

  async maybeSingle() {
    const result = await this.execute();
    return { ...result, data: result.data?.[0] || null };
  }

  then(resolve, reject) {
    return this.execute().then(resolve, reject);
  }
}

function setup(opportunities = []) {
  const database = new FakeDatabase(opportunities);
  class AuthVerificationError extends Error {
    constructor(message, status = 401) {
      super(message);
      this.status = status;
    }
  }
  const presentationPath = fileURLToPath(new URL("../../../lib/opportunities/presentation.ts", import.meta.url));
  const http = loadTypeScriptModule(fileURLToPath(new URL("../../../lib/opportunities/http.ts", import.meta.url)));
  const sanitize = loadTypeScriptModule(fileURLToPath(new URL("../../../lib/opportunities/sanitize.ts", import.meta.url)));
  const presentation = loadTypeScriptModule(presentationPath, {
    "./http": http,
    "./sanitize": sanitize,
  });
  const fakeOpportunityRow = {
    id: "99999999-9999-4999-8999-999999999999",
    provider: "jobicy",
    externalId: "live-1",
    title: "Live Remote Engineer",
    companyName: "Example Org",
    companyDisplayType: "employer",
    description: "Build web applications.",
    summary: "Build web applications.",
    location: "India",
    country: "India",
    remoteEligibility: "India",
    employmentType: "Full Time",
    experienceLevel: "Mid",
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: null,
    salaryPeriod: null,
    skills: [],
    category: "Engineering",
    publishedAt: "2026-12-01T00:00:00Z",
    expiresAt: null,
    sourceUrl: "https://jobicy.com/jobs/live-1",
    applicationUrl: "https://jobicy.com/jobs/live-1",
    attributionText: "Source: Jobicy",
    lastVerifiedAt: "2026-12-01T00:00:00Z",
    sourceStatus: "active",
  };
  const sharedMocks = {
    "next/server": { NextResponse: { json: (body, options = {}) => ({ body, status: options.status ?? 200 }) } },
    "@/lib/server/verify-firebase-token": {
      AuthVerificationError,
      verifyFirebaseToken: async (request) => {
        const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
        if (!token) throw new AuthVerificationError("Unauthorized.", 401);
        if (token === "invalid") throw new AuthVerificationError("Invalid token.", 401);
        return { uid: token };
      },
    },
    "@/lib/supabase/admin": { getSupabaseAdmin: () => database },
    "@/lib/opportunities/adapters": {
      opportunityAdapters: {
        jobicy: {
          getJobDetails: async (externalId) =>
            externalId === "live-1" ? fakeOpportunityRow : null,
        },
        himalayas: {
          getJobDetails: async () => null,
        },
      },
    },
    "@/lib/opportunities/presentation": presentation,
    "@/lib/opportunities/sanitize": sanitize,
  };
  const loadRoute = (relative) =>
    loadTypeScriptModule(fileURLToPath(new URL(relative, import.meta.url)), sharedMocks);
  return {
    database,
    save: loadRoute("./[id]/save/route.ts"),
    saved: loadRoute("./saved/route.ts"),
  };
}

function makeRequest(token, method, url, body) {
  const headers = new Headers();
  if (token) headers.set("authorization", `Bearer ${token}`);
  if (body !== undefined) headers.set("content-type", "application/json");
  const request = new Request(`http://localhost${url}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  Object.defineProperty(request, "nextUrl", { value: new URL(request.url) });
  return request;
}

const context = (id) => ({ params: Promise.resolve({ id }) });

function opportunity(overrides = {}) {
  const id = crypto.randomUUID();
  return {
    id,
    source_id: "jobicy",
    external_id: `job-${id}`,
    title: "Software Engineer",
    company_name: "Example Corp",
    company_display_type: "employer",
    description: "Build reliable software.",
    summary: "Remote role.",
    location: "Remote",
    country: "India",
    remote_eligibility: "India eligible",
    employment_type: "Full Time",
    experience_level: "Mid-level",
    salary_min: 100,
    salary_max: 200,
    salary_currency: "USD",
    salary_period: "year",
    skills: ["TypeScript"],
    category: "Engineering",
    published_at: "2026-01-01T00:00:00.000Z",
    expires_at: null,
    source_url: "https://jobicy.com/jobs/123",
    application_url: "https://jobicy.com/jobs/123",
    attribution_text: "Source: Jobicy - original listing",
    last_verified_at: new Date().toISOString(),
    source_status: "active",
    ...overrides,
  };
}

test("saved routes reject missing and invalid Firebase tokens", async () => {
  const api = setup([opportunity()]);
  const id = api.database.opportunities[0].id;
  assert.equal((await api.save.POST(makeRequest(null, "POST", `/api/opportunities/${id}/save`), context(id))).status, 401);
  assert.equal((await api.save.POST(makeRequest("invalid", "POST", `/api/opportunities/${id}/save`), context(id))).status, 401);
  assert.equal((await api.saved.GET(makeRequest(null, "GET", "/api/opportunities/saved"))).status, 401);
});

test("save derives ownership from verified UID and repeated saves are idempotent", async () => {
  const api = setup([opportunity()]);
  const item = api.database.opportunities[0];
  const request = () => makeRequest("user-a", "POST", `/api/opportunities/${item.id}/save`, { user_id: "user-b" });
  const first = await api.save.POST(request(), context(item.id));
  const second = await api.save.POST(request(), context(item.id));

  assert.equal(first.status, 201);
  assert.equal(second.status, 200);
  assert.equal(api.database.saved_opportunities.length, 1);
  assert.equal(api.database.saved_opportunities[0].user_id, "user-a");
  assert.equal(api.database.saved_opportunities[0].status, "saved");
});

test("unsave removes only the authenticated user's record", async () => {
  const api = setup([opportunity()]);
  const item = api.database.opportunities[0];
  await api.save.POST(makeRequest("user-a", "POST", `/api/opportunities/${item.id}/save`), context(item.id));

  const intruder = await api.save.DELETE(makeRequest("user-b", "DELETE", `/api/opportunities/${item.id}/save`), context(item.id));
  assert.equal(intruder.body.removed, false);
  assert.equal(api.database.saved_opportunities[0].user_id, "user-a");

  const owner = await api.save.DELETE(makeRequest("user-a", "DELETE", `/api/opportunities/${item.id}/save`), context(item.id));
  assert.equal(owner.body.removed, true);
  assert.equal(api.database.saved_opportunities.length, 0);
});

test("saved listing is user-scoped and supports limit/offset pagination", async () => {
  const opportunities = Array.from({ length: 4 }, (_, index) => opportunity({ external_id: `job-${index}` }));
  const api = setup(opportunities);
  for (const item of opportunities) {
    await api.save.POST(makeRequest("user-a", "POST", `/api/opportunities/${item.id}/save`), context(item.id));
  }
  await api.save.POST(makeRequest("user-b", "POST", `/api/opportunities/${opportunities[0].id}/save`), context(opportunities[0].id));

  const firstPage = await api.saved.GET(makeRequest("user-a", "GET", "/api/opportunities/saved?limit=2&offset=0"));
  const secondPage = await api.saved.GET(makeRequest("user-a", "GET", "/api/opportunities/saved?limit=2&offset=2"));
  const otherUser = await api.saved.GET(makeRequest("user-b", "GET", `/api/opportunities/saved?ids=${opportunities[1].id}`));

  assert.equal(firstPage.body.total, 4);
  assert.equal(firstPage.body.savedOpportunities.length, 2);
  assert.equal(firstPage.body.hasMore, true);
  assert.equal(secondPage.body.savedOpportunities.length, 2);
  assert.equal(secondPage.body.hasMore, false);
  assert.deepEqual(otherUser.body.savedIds, []);
});

test("invalid IDs, missing rows, expired listings, and unsafe URLs are rejected or redacted", async () => {
  const expired = opportunity({ expires_at: "2000-01-01T00:00:00.000Z" });
  const unsafe = opportunity({
    source_url: "javascript:alert(1)",
    application_url: "javascript:alert(1)",
  });
  const api = setup([expired, unsafe]);

  assert.equal((await api.save.POST(makeRequest("user-a", "POST", "/api/opportunities/not-a-uuid/save"), context("not-a-uuid"))).status, 400);
  assert.equal((await api.save.POST(makeRequest("user-a", "POST", `/api/opportunities/${crypto.randomUUID()}/save`), context(crypto.randomUUID()))).status, 404);
  assert.equal((await api.save.POST(makeRequest("user-a", "POST", `/api/opportunities/${expired.id}/save`), context(expired.id))).status, 404);
  assert.equal((await api.save.POST(makeRequest("user-a", "POST", `/api/opportunities/${unsafe.id}/save`), context(unsafe.id))).status, 404);
  assert.equal((await api.saved.GET(makeRequest("user-a", "GET", "/api/opportunities/saved?ids=bad-id"))).status, 400);
});

test("saved and detail payloads expose the persisted opportunity ID so card actions stay enabled", async () => {
  const api = setup([opportunity()]);
  const item = api.database.opportunities[0];
  await api.save.POST(makeRequest("user-a", "POST", `/api/opportunities/${item.id}/save`), context(item.id));

  const response = await api.saved.GET(makeRequest("user-a", "GET", "/api/opportunities/saved"));
  const saved = response.body.savedOpportunities[0];

  assert.equal(saved.opportunity.id, item.id);
  assert.equal(saved.opportunity.databaseId, item.id);
  assert.equal(saved.opportunity.sourceUrl, item.source_url);
});

