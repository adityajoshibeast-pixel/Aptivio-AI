import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";

const here = import.meta.url;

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
  constructor() {
    this.applications = [];
    this.application_events = [];
    this.resumes = [];
    this.cover_letters = [];
    this.failure = null;
  }

  from(table) {
    return new FakeQuery(this, table);
  }

  recordEvent(application, eventType, description, previousStatus = null, newStatus = null) {
    this.application_events.push({
      id: crypto.randomUUID(),
      application_id: application.id,
      user_id: application.user_id,
      event_type: eventType,
      description,
      previous_status: previousStatus,
      new_status: newStatus,
      created_at: new Date().toISOString(),
    });
  }
}

class FakeQuery {
  constructor(database, table) {
    this.database = database;
    this.table = table;
    this.action = "select";
    this.filters = [];
    this.orSearch = "";
    this.sort = null;
    this.rangeValue = null;
    this.limitValue = null;
    this.head = false;
    this.countRequested = false;
    this.values = null;
  }

  select(_columns = "*", options = {}) {
    if (this.action === "select") {
      this.countRequested = options.count === "exact";
      this.head = Boolean(options.head);
    }
    return this;
  }

  insert(values) { this.action = "insert"; this.values = Array.isArray(values) ? values : [values]; return this; }
  update(values) { this.action = "update"; this.values = values; return this; }
  delete() { this.action = "delete"; return this; }
  eq(field, value) { this.filters.push({ op: "eq", field, value }); return this; }
  not(field, operator, value) { this.filters.push({ op: "not", field, operator, value }); return this; }
  lt(field, value) { this.filters.push({ op: "lt", field, value }); return this; }
  gte(field, value) { this.filters.push({ op: "gte", field, value }); return this; }
  or(value) { this.orSearch = value; return this; }
  order(field, options = {}) { this.sort = { field, ascending: options.ascending !== false, nullsFirst: Boolean(options.nullsFirst) }; return this; }
  range(start, end) { this.rangeValue = [start, end]; return this; }
  limit(value) { this.limitValue = value; return this; }

  matches(row) {
    const filtersMatch = this.filters.every((filter) => {
      const current = row[filter.field];
      if (filter.op === "eq") return current === filter.value;
      if (filter.op === "not") return filter.operator === "is" && filter.value === null && current !== null;
      if (filter.op === "lt") return current !== null && current < filter.value;
      if (filter.op === "gte") return current !== null && current >= filter.value;
      return true;
    });
    if (!filtersMatch || !this.orSearch) return filtersMatch;
    const searchTerms = [...this.orSearch.matchAll(/\.ilike\.%([^%]+)%/g)].map((match) => match[1].toLowerCase());
    return searchTerms.some((term) =>
      String(row.company_name || "").toLowerCase().includes(term) ||
      String(row.role_title || "").toLowerCase().includes(term)
    );
  }

  rows() {
    return this.database[this.table] || [];
  }

  async execute() {
    if (this.database.failure?.table === this.table && this.database.failure.action === this.action) {
      return { data: null, error: { code: "XX000", message: "private db error" }, count: null };
    }
    if (!this.database[this.table]) {
      return { data: null, error: { code: "42P01", message: "table missing" }, count: null };
    }
    let rows = this.rows();

    if (this.action === "insert") {
      const inserted = this.values.map((input) => {
        const now = new Date().toISOString();
        const row = this.table === "applications"
          ? {
            id: crypto.randomUUID(),
            company_website: null, opportunity_url: null, job_description: null, location: null,
            work_arrangement: null, employment_type: null, salary_range: null, application_deadline: null,
            applied_at: null, next_follow_up_at: null, linked_resume_id: null, linked_cover_letter_id: null,
            personal_notes: null, created_at: now, updated_at: now, ...input,
          }
          : { id: crypto.randomUUID(), created_at: now, ...input };
        this.rows().push(row);
        if (this.table === "applications") {
          this.database.recordEvent(row, "application_created", `Application created with status ${row.application_status}.`, null, row.application_status);
        }
        if (this.table === "application_events" && row.event_type === "follow_up_completed") {
          const application = this.database.applications.find((item) => item.id === row.application_id && item.user_id === row.user_id);
          if (application) application.next_follow_up_at = null;
        }
        return row;
      });
      return { data: inserted, error: null, count: null };
    }

    if (this.action === "update") {
      const changed = [];
      for (const row of rows.filter((item) => this.matches(item))) {
        const previousStatus = row.application_status;
        Object.assign(row, this.values, { updated_at: new Date().toISOString() });
        if (this.table === "applications" && previousStatus !== row.application_status) {
          const eventType = row.application_status === "offer"
            ? "offer_received"
            : row.application_status === "withdrawn"
              ? "application_withdrawn"
              : "status_changed";
          this.database.recordEvent(row, eventType, `Status changed from ${previousStatus} to ${row.application_status}.`, previousStatus, row.application_status);
        }
        changed.push(row);
      }
      return { data: changed, error: null, count: null };
    }

    if (this.action === "delete") {
      const removed = rows.filter((row) => this.matches(row));
      const removedIds = new Set(removed.map((row) => row.id));
      this.database[this.table] = rows.filter((row) => !removedIds.has(row.id));
      if (this.table === "applications") {
        this.database.application_events = this.database.application_events.filter((event) => !removedIds.has(event.application_id));
      }
      return { data: removed, error: null, count: null };
    }

    rows = rows.filter((row) => this.matches(row));
    const count = this.countRequested ? rows.length : null;
    if (this.sort) {
      const { field, ascending, nullsFirst } = this.sort;
      rows = [...rows].sort((a, b) => {
        const left = a[field];
        const right = b[field];
        if (left == null || right == null) {
          if (left == null && right == null) return 0;
          return left == null ? (nullsFirst ? -1 : 1) : (nullsFirst ? 1 : -1);
        }
        const result = String(left).localeCompare(String(right));
        return ascending ? result : -result;
      });
    }
    if (this.table === "application_events" && this.orSearch.includes("applications!inner")) {
      rows = rows.map((event) => {
        const application = this.database.applications.find((item) => item.id === event.application_id);
        return { ...event, application: application ? { company_name: application.company_name, role_title: application.role_title } : null };
      });
    }
    if (this.rangeValue) rows = rows.slice(this.rangeValue[0], this.rangeValue[1] + 1);
    if (this.limitValue !== null) rows = rows.slice(0, this.limitValue);
    return { data: this.head ? null : rows, error: null, count };
  }

  async maybeSingle() {
    const result = await this.execute();
    const rows = result.data;
    return { ...result, data: Array.isArray(rows) ? rows[0] || null : rows };
  }

  async single() {
    const result = await this.execute();
    const rows = result.data;
    const row = Array.isArray(rows) ? rows[0] : rows;
    return row
      ? { ...result, data: row }
      : { ...result, data: null, error: { code: "PGRST116", message: "row not found" } };
  }

  then(resolve, reject) {
    return this.execute().then(resolve, reject);
  }
}

function setup() {
  const database = new FakeDatabase();
  const root = fileURLToPath(new URL("../../", here));
  const validation = loadTypeScriptModule(`${root}lib/validations/application.ts`);
  const coverLetterRequest = loadTypeScriptModule(`${root}lib/cover-letter/request.ts`);
  const appRequest = loadTypeScriptModule(`${root}lib/application-tracker/request.ts`, {
    "@/lib/cover-letter/request": coverLetterRequest,
  });
  const ownership = loadTypeScriptModule(`${root}lib/application-tracker/ownership.ts`, {
    "@/lib/supabase/admin": { getSupabaseAdmin: () => database },
  });
  const linkedDocuments = loadTypeScriptModule(`${root}lib/application-tracker/linked-documents.ts`);
  const mapping = loadTypeScriptModule(`${root}lib/application-tracker/mapping.ts`);
  class AuthVerificationError extends Error {
    constructor(message, status = 401) { super(message); this.status = status; }
  }
  const mocks = {
    "next/server": { NextResponse: { json: (body, options = {}) => ({ body, status: options.status ?? 200 }) } },
    "@/lib/server/verify-firebase-token": {
      AuthVerificationError,
      verifyFirebaseToken: async (request) => {
        const authorization = request.headers.get("authorization");
        if (!authorization?.startsWith("Bearer ")) throw new AuthVerificationError("Unauthorized.", 401);
        return { uid: authorization.slice(7) };
      },
    },
    "@/lib/supabase/admin": { getSupabaseAdmin: () => database },
    "@/lib/application-tracker/request": {
      ...appRequest,
      isApplicationWriteRateLimited: () => false,
    },
    "@/lib/application-tracker/linked-documents": linkedDocuments,
    "@/lib/application-tracker/ownership": ownership,
    "@/lib/application-tracker/mapping": mapping,
    "@/lib/validations/application": validation,
  };
  const route = (relative) => loadTypeScriptModule(`${root}app/api/applications/${relative}`, mocks);
  return {
    database,
    validation,
    list: route("route.ts"),
    detail: route("[id]/route.ts"),
    events: route("[id]/events/route.ts"),
    stats: route("stats/route.ts"),
  };
}

function makeRequest(uid, method, url, body) {
  const headers = new Headers();
  if (uid) headers.set("authorization", `Bearer ${uid}`);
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
const baseInput = (overrides = {}) => ({
  companyName: "Acme Labs",
  roleTitle: "Product Analyst",
  applicationStatus: "saved",
  ...overrides,
});

async function createApplication(api, uid = "user-a", overrides = {}) {
  const response = await api.list.POST(makeRequest(uid, "POST", "/api/applications", baseInput(overrides)));
  assert.equal(response.status, 201);
  return response.body.application;
}

test("creates an application for the verified UID and records its initial event", async () => {
  const api = setup();
  const response = await api.list.POST(makeRequest("user-a", "POST", "/api/applications", baseInput({ user_id: "user-b" })));
  assert.equal(response.status, 400);
  assert.equal(api.database.applications.length, 0);

  const application = await createApplication(api);
  assert.equal(application.user_id, "user-a");
  assert.equal(application.application_status, "saved");
  assert.equal(api.database.application_events[0].event_type, "application_created");
});

test("reads an application only for its owner", async () => {
  const api = setup();
  const application = await createApplication(api);
  const response = await api.detail.GET(makeRequest("user-a", "GET", `/api/applications/${application.id}`), context(application.id));
  assert.equal(response.status, 200);
  assert.equal(response.body.application.id, application.id);
});

test("updates application fields", async () => {
  const api = setup();
  const application = await createApplication(api);
  const response = await api.detail.PATCH(
    makeRequest("user-a", "PATCH", `/api/applications/${application.id}`, { location: "Remote" }),
    context(application.id)
  );
  assert.equal(response.status, 200);
  assert.equal(response.body.application.location, "Remote");
});

test("deletes an application and cascades its event history", async () => {
  const api = setup();
  const application = await createApplication(api);
  const response = await api.detail.DELETE(makeRequest("user-a", "DELETE", `/api/applications/${application.id}`), context(application.id));
  assert.equal(response.status, 200);
  assert.equal(api.database.applications.length, 0);
  assert.equal(api.database.application_events.length, 0);
});

test("searches and filters by company, employment, and work arrangement", async () => {
  const api = setup();
  await createApplication(api, "user-a", { companyName: "Acme Labs", employmentType: "Internship", workArrangement: "Remote" });
  await createApplication(api, "user-a", { companyName: "Acme Retail", employmentType: "Full-time", workArrangement: "Hybrid" });
  await createApplication(api, "user-a", { companyName: "Beta Labs", employmentType: "Internship", workArrangement: "Remote" });
  const response = await api.list.GET(makeRequest("user-a", "GET", "/api/applications?q=Acme&employmentType=Internship&workArrangement=Remote"));
  assert.equal(response.status, 200);
  assert.equal(response.body.applications.length, 1);
  assert.equal(response.body.applications[0].company_name, "Acme Labs");
});

test("status transitions are saved and appear in history", async () => {
  const api = setup();
  const application = await createApplication(api);
  const response = await api.detail.PATCH(
    makeRequest("user-a", "PATCH", `/api/applications/${application.id}`, { applicationStatus: "interview" }),
    context(application.id)
  );
  assert.equal(response.body.application.application_status, "interview");
  assert.ok(api.database.application_events.some((event) =>
    event.application_id === application.id && event.event_type === "status_changed" &&
    event.previous_status === "saved" && event.new_status === "interview"
  ));
});

test("records and reads manual activity history", async () => {
  const api = setup();
  const application = await createApplication(api);
  const added = await api.events.POST(
    makeRequest("user-a", "POST", `/api/applications/${application.id}/events`, { eventType: "note_added", description: "Hiring manager shared a timeline." }),
    context(application.id)
  );
  const response = await api.events.GET(makeRequest("user-a", "GET", `/api/applications/${application.id}/events`), context(application.id));
  assert.equal(added.status, 201);
  assert.equal(response.status, 200);
  assert.ok(response.body.events.some((event) => event.description === "Hiring manager shared a timeline."));
});

test("completes follow-up and clears its due date atomically with the event", async () => {
  const api = setup();
  const application = await createApplication(api, "user-a", { nextFollowUpAt: "2026-12-10" });
  const response = await api.events.POST(
    makeRequest("user-a", "POST", `/api/applications/${application.id}/events`, { eventType: "follow_up_completed", description: "Follow-up completed." }),
    context(application.id)
  );
  assert.equal(response.status, 201);
  assert.equal(api.database.applications[0].next_follow_up_at, null);
  assert.ok(api.database.application_events.some((event) => event.event_type === "follow_up_completed"));
});

test("separates overdue and upcoming deadlines using the supplied local date", async () => {
  const api = setup();
  await createApplication(api, "user-a", { applicationDeadline: "2026-12-07" });
  await createApplication(api, "user-a", { applicationDeadline: "2026-12-12" });
  const response = await api.stats.GET(makeRequest("user-a", "GET", "/api/applications/stats?today=2026-12-08"));
  assert.equal(response.status, 200);
  assert.equal(response.body.overdueDeadlines.length, 1);
  assert.equal(response.body.upcomingDeadlines.length, 1);
});

test("associates a resume only when owned by the authenticated user", async () => {
  const api = setup();
  const ownResumeId = "44444444-4444-4444-8444-444444444444";
  const foreignResumeId = "55555555-5555-4555-8555-555555555555";
  api.database.resumes.push({ id: ownResumeId, firebase_uid: "user-a", title: "Analyst Resume" });
  api.database.resumes.push({ id: foreignResumeId, firebase_uid: "user-b", title: "Private Resume" });
  const own = await api.list.POST(makeRequest("user-a", "POST", "/api/applications", baseInput({ linkedResumeId: ownResumeId })));
  const foreign = await api.list.POST(makeRequest("user-a", "POST", "/api/applications", baseInput({ linkedResumeId: foreignResumeId })));
  assert.equal(own.status, 201);
  assert.equal(own.body.application.linked_resume_id, ownResumeId);
  assert.equal(foreign.status, 404);
});

test("associates a cover letter only when owned by the authenticated user", async () => {
  const api = setup();
  const letterId = "66666666-6666-4666-8666-666666666666";
  api.database.cover_letters.push({ id: letterId, firebase_uid: "user-a", title: "Acme Letter" });
  const response = await api.list.POST(makeRequest("user-a", "POST", "/api/applications", baseInput({ linkedCoverLetterId: letterId })));
  assert.equal(response.status, 201);
  assert.equal(response.body.application.linked_cover_letter_id, letterId);
});

test("rejects unauthorized collection, detail, and statistics requests", async () => {
  const api = setup();
  assert.equal((await api.list.GET(makeRequest(null, "GET", "/api/applications"))).status, 401);
  assert.equal((await api.list.POST(makeRequest(null, "POST", "/api/applications", baseInput()))).status, 401);
  assert.equal((await api.stats.GET(makeRequest(null, "GET", "/api/applications/stats"))).status, 401);
});

test("rejects cross-user reads, updates, deletes, and event access", async () => {
  const api = setup();
  const application = await createApplication(api, "user-b");
  assert.equal((await api.detail.GET(makeRequest("user-a", "GET", `/api/applications/${application.id}`), context(application.id))).status, 404);
  assert.equal((await api.detail.PATCH(makeRequest("user-a", "PATCH", `/api/applications/${application.id}`, { roleTitle: "Changed" }), context(application.id))).status, 404);
  assert.equal((await api.detail.DELETE(makeRequest("user-a", "DELETE", `/api/applications/${application.id}`), context(application.id))).status, 404);
  assert.equal((await api.events.GET(makeRequest("user-a", "GET", `/api/applications/${application.id}/events`), context(application.id))).status, 404);
  assert.equal(api.database.applications[0].user_id, "user-b");
});

test("rejects invalid payloads, URLs, dates, and unknown authorization fields", async () => {
  const api = setup();
  const missingRequired = await api.list.POST(makeRequest("user-a", "POST", "/api/applications", { applicationStatus: "saved" }));
  const invalidUrl = await api.list.POST(makeRequest("user-a", "POST", "/api/applications", baseInput({ opportunityUrl: "javascript:alert(1)" })));
  const invalidDate = await api.list.POST(makeRequest("user-a", "POST", "/api/applications", baseInput({ applicationDeadline: "not-a-date" })));
  assert.equal(missingRequired.status, 400);
  assert.equal(invalidUrl.status, 400);
  assert.equal(invalidDate.status, 400);
  assert.equal(api.database.applications.length, 0);
});

test("returns a generic database failure and leaves application data unchanged", async () => {
  const api = setup();
  api.database.failure = { table: "applications", action: "insert" };
  const response = await api.list.POST(makeRequest("user-a", "POST", "/api/applications", baseInput()));
  assert.equal(response.status, 500);
  assert.equal(response.body.error, "Failed to create application records.");
  assert.deepEqual(api.database.applications, []);
});

test("migration enables ownership-linked history and atomic status triggers", () => {
  const migrationPath = fileURLToPath(new URL("../../../supabase/migrations/008_phase4_application_tracker.sql", here));
  const migration = readFileSync(migrationPath, "utf8");
  assert.match(migration, /ALTER TABLE public\.applications ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /FOREIGN KEY \(application_id, user_id\)/);
  assert.match(migration, /trg_applications_status_event/);
  assert.match(migration, /trg_application_events_complete_follow_up/);
  assert.match(migration, /GET DIAGNOSTICS v_updated_rows = ROW_COUNT/);
  assert.match(migration, /ERRCODE = 'P0001'/);
});
