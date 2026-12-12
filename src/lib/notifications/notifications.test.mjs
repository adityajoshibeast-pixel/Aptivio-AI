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
    this.notifications = [];
    this.notification_preferences = [];
    this.failure = null;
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
    this.values = null;
    this.sort = null;
    this.rangeValue = null;
    this.countRequested = false;
    this.head = false;
    this.singleMode = "";
  }

  select(_columns = "*", options = {}) {
    this.countRequested = options.count === "exact";
    this.head = Boolean(options.head);
    return this;
  }
  update(values) { this.action = "update"; this.values = values; return this; }
  upsert(values) { this.action = "upsert"; this.values = values; return this; }
  eq(field, value) { this.filters.push({ op: "eq", field, value }); return this; }
  is(field, value) { this.filters.push({ op: "is", field, value }); return this; }
  order(field, options = {}) { this.sort = { field, ascending: options.ascending !== false }; return this; }
  range(start, end) { this.rangeValue = [start, end]; return this; }
  maybeSingle() { this.singleMode = "maybe"; return this.execute(); }
  single() { this.singleMode = "single"; return this.execute(); }
  then(resolve, reject) { return this.execute().then(resolve, reject); }

  matches(row) {
    return this.filters.every((filter) => filter.op === "eq"
      ? row[filter.field] === filter.value
      : row[filter.field] === filter.value);
  }

  async execute() {
    if (this.database.failure?.table === this.table && this.database.failure.action === this.action) {
      return { data: null, error: { code: "XX000", message: "private database error" }, count: null };
    }
    if (!this.database[this.table]) {
      return { data: null, error: { code: "42P01", message: "table missing" }, count: null };
    }

    const rows = this.database[this.table];
    if (this.action === "upsert") {
      const current = rows.find((row) => row.user_id === this.values.user_id);
      if (current) Object.assign(current, this.values, { updated_at: new Date().toISOString() });
      else rows.push({ created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...this.values });
      const upserted = current || rows[rows.length - 1];
      return { data: this.singleMode ? upserted : [upserted], error: null, count: null };
    }

    let matching = rows.filter((row) => this.matches(row));
    const count = this.countRequested ? matching.length : null;
    if (this.action === "update") {
      for (const row of matching) Object.assign(row, this.values, { updated_at: new Date().toISOString() });
      return { data: this.singleMode ? matching[0] || null : matching, error: null, count };
    }

    if (this.sort) {
      matching = matching.sort((a, b) => {
        const order = String(a[this.sort.field]).localeCompare(String(b[this.sort.field]));
        return this.sort.ascending ? order : -order;
      });
    }
    if (this.rangeValue) matching = matching.slice(this.rangeValue[0], this.rangeValue[1] + 1);
    if (this.head) matching = [];
    if (this.singleMode) {
      return { data: matching[0] || null, error: null, count };
    }
    return { data: matching, error: null, count };
  }
}

function setup() {
  const root = fileURLToPath(new URL("../../app/", here));
  const database = new FakeDatabase();
  const preferenceModule = loadTypeScriptModule(
    fileURLToPath(new URL("./preferences.ts", here))
  );
  const validationModule = loadTypeScriptModule(
    fileURLToPath(new URL("../validations/notification.ts", here)),
    { "@/lib/notifications/preferences": preferenceModule }
  );
  class AuthVerificationError extends Error {
    constructor(message, status = 401) { super(message); this.status = status; }
  }
  const mocks = {
    "@/lib/server/verify-firebase-token": {
      AuthVerificationError,
      verifyFirebaseToken: async (request) => {
        const uid = request.headers.get("authorization")?.replace(/^Bearer /, "");
        if (!uid) throw new AuthVerificationError("Missing or malformed Authorization Bearer token.");
        return { uid };
      },
    },
    "@/lib/supabase/admin": { getSupabaseAdmin: () => database },
    "@/lib/notifications/request": {
      isNotificationWriteRateLimited: () => false,
      notificationDatabaseFailure: () => Response.json({ error: "Could not complete the notification request." }, { status: 500 }),
    },
    "@/lib/application-tracker/request": {
      RequestBodyError: class RequestBodyError extends Error {},
      readJsonBody: async (request) => request.json(),
    },
    "@/lib/notifications/preferences": preferenceModule,
    "@/lib/validations/notification": validationModule,
  };
  const route = (relative) => loadTypeScriptModule(`${root}api/notifications/${relative}`, mocks);
  return {
    database,
    list: route("route.ts"),
    detail: route("[id]/route.ts"),
    readAll: route("read-all/route.ts"),
    preferences: route("preferences/route.ts"),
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
const makeNotification = (overrides = {}) => ({
  id: crypto.randomUUID(),
  user_id: "user-a",
  application_id: crypto.randomUUID(),
  category: "follow_up",
  title: "Follow-up due today",
  body: "Open this application to review and complete the scheduled follow-up.",
  source_date: "2026-12-08",
  reminder_days_before: 0,
  read_at: null,
  resolved_at: null,
  created_at: new Date().toISOString(),
  application: { id: crypto.randomUUID(), company_name: "Acme", role_title: "Analyst" },
  ...overrides,
});

test("lists only the verified user's notifications and calculates active unread count", async () => {
  const api = setup();
  api.database.notifications.push(makeNotification());
  api.database.notifications.push(makeNotification({ user_id: "user-b" }));
  api.database.notifications.push(makeNotification({ read_at: new Date().toISOString() }));
  api.database.notifications.push(makeNotification({ resolved_at: new Date().toISOString() }));
  const response = await api.list.GET(makeRequest("user-a", "GET", "/api/notifications?limit=20"));
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.notifications.length, 3);
  assert.equal(payload.unreadCount, 1);
  assert.ok(payload.notifications.every((notification) => notification.user_id === "user-a"));
});

test("filters to active unread notifications when requested", async () => {
  const api = setup();
  api.database.notifications.push(makeNotification());
  api.database.notifications.push(makeNotification({ read_at: new Date().toISOString() }));
  api.database.notifications.push(makeNotification({ resolved_at: new Date().toISOString() }));
  const response = await api.list.GET(makeRequest("user-a", "GET", "/api/notifications?unreadOnly=true"));
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.notifications.length, 1);
  assert.equal(payload.unreadCount, 1);
});

test("marks an owned notification read and unread", async () => {
  const api = setup();
  const notification = makeNotification();
  api.database.notifications.push(notification);
  const readResponse = await api.detail.PATCH(
    makeRequest("user-a", "PATCH", `/api/notifications/${notification.id}`, { read: true }),
    context(notification.id)
  );
  assert.equal(readResponse.status, 200);
  assert.ok(notification.read_at);

  const unreadResponse = await api.detail.PATCH(
    makeRequest("user-a", "PATCH", `/api/notifications/${notification.id}`, { read: false }),
    context(notification.id)
  );
  assert.equal(unreadResponse.status, 200);
  assert.equal(notification.read_at, null);
});

test("prevents cross-user notification updates", async () => {
  const api = setup();
  const notification = makeNotification({ user_id: "user-b" });
  api.database.notifications.push(notification);
  const response = await api.detail.PATCH(
    makeRequest("user-a", "PATCH", `/api/notifications/${notification.id}`, { read: true }),
    context(notification.id)
  );
  assert.equal(response.status, 404);
  assert.equal(notification.read_at, null);
});

test("marks only the authenticated user's unread notifications as read", async () => {
  const api = setup();
  const own = makeNotification();
  const other = makeNotification({ user_id: "user-b" });
  api.database.notifications.push(own, other);
  const response = await api.readAll.POST(makeRequest("user-a", "POST", "/api/notifications/read-all"));
  assert.equal(response.status, 200);
  assert.ok(own.read_at);
  assert.equal(other.read_at, null);
});

test("returns default notification preferences and persists owned preferences", async () => {
  const api = setup();
  const defaults = await api.preferences.GET(makeRequest("user-a", "GET", "/api/notifications/preferences"));
  assert.deepEqual((await defaults.json()).preferences, {
    followUpRemindersEnabled: true,
    followUpReminderDays: [1, 0],
    deadlineRemindersEnabled: true,
    deadlineReminderDays: [7, 1, 0],
  });

  const preferences = {
    followUpRemindersEnabled: true,
    followUpReminderDays: [3, 0],
    deadlineRemindersEnabled: false,
    deadlineReminderDays: [],
  };
  const saved = await api.preferences.PUT(
    makeRequest("user-a", "PUT", "/api/notifications/preferences", preferences)
  );
  assert.equal(saved.status, 200);
  assert.equal(api.database.notification_preferences[0].user_id, "user-a");
  assert.deepEqual((await saved.json()).preferences, preferences);
});

test("rejects unauthorized requests and client-supplied user IDs", async () => {
  const api = setup();
  assert.equal((await api.list.GET(makeRequest(null, "GET", "/api/notifications"))).status, 401);
  assert.equal((await api.readAll.POST(makeRequest(null, "POST", "/api/notifications/read-all"))).status, 401);
  assert.equal((await api.preferences.GET(makeRequest(null, "GET", "/api/notifications/preferences"))).status, 401);
  const response = await api.preferences.PUT(
    makeRequest("user-a", "PUT", "/api/notifications/preferences", {
      followUpRemindersEnabled: true,
      followUpReminderDays: [0],
      deadlineRemindersEnabled: true,
      deadlineReminderDays: [0],
      user_id: "user-b",
    })
  );
  assert.equal(response.status, 400);
  assert.equal(api.database.notification_preferences.length, 0);
});

test("rejects invalid notification IDs, bodies, and reminder intervals", async () => {
  const api = setup();
  const invalidId = await api.detail.PATCH(
    makeRequest("user-a", "PATCH", "/api/notifications/not-a-uuid", { read: true }),
    context("not-a-uuid")
  );
  const invalidRead = await api.detail.PATCH(
    makeRequest("user-a", "PATCH", "/api/notifications/123e4567-e89b-42d3-a456-426614174000", { read: "yes" }),
    context("123e4567-e89b-42d3-a456-426614174000")
  );
  const invalidPreferences = await api.preferences.PUT(
    makeRequest("user-a", "PUT", "/api/notifications/preferences", {
      followUpRemindersEnabled: true,
      followUpReminderDays: [2],
      deadlineRemindersEnabled: true,
      deadlineReminderDays: [0],
    })
  );
  const duplicateIntervals = await api.preferences.PUT(
    makeRequest("user-a", "PUT", "/api/notifications/preferences", {
      followUpRemindersEnabled: true,
      followUpReminderDays: [3, 3],
      deadlineRemindersEnabled: true,
      deadlineReminderDays: [0],
    })
  );
  assert.equal(invalidId.status, 400);
  assert.equal(invalidRead.status, 400);
  assert.equal(invalidPreferences.status, 400);
  assert.equal(duplicateIntervals.status, 400);
});

test("does not expose internal database error details", async () => {
  const api = setup();
  api.database.failure = { table: "notifications", action: "select" };
  const response = await api.list.GET(makeRequest("user-a", "GET", "/api/notifications"));
  const payload = await response.json();
  assert.equal(response.status, 500);
  assert.equal(payload.error, "Could not complete the notification request.");
  assert.doesNotMatch(JSON.stringify(payload), /private database error/i);
});

test("migration enforces idempotent reminders, current-date windows, and completed-follow-up resolution", () => {
  const migrationPath = fileURLToPath(new URL("../../../supabase/migrations/009_phase4_notifications.sql", here));
  const migration = readFileSync(migrationPath, "utf8");
  const applicationMigration = readFileSync(
    fileURLToPath(new URL("../../../supabase/migrations/008_phase4_application_tracker.sql", here)),
    "utf8"
  );
  assert.match(migration, /UNIQUE \(\s*user_id, application_id, category, source_date, reminder_days_before\s*\)/);
  assert.match(migration, /ON CONFLICT \(user_id, application_id, category, source_date, reminder_days_before\)/);
  assert.match(migration, /INSERT INTO public\.notifications/);
  assert.match(migration, /a\.next_follow_up_at < p_as_of/);
  assert.match(migration, /a\.next_follow_up_at - p_as_of = reminder\.days_before/);
  assert.match(migration, /a\.application_deadline >= p_as_of/);
  assert.match(migration, /a\.application_status NOT IN \('offer', 'rejected', 'withdrawn'\)/);
  assert.match(migration, /OLD\.next_follow_up_at IS DISTINCT FROM NEW\.next_follow_up_at/);
  assert.match(migration, /CREATE TRIGGER trg_resolve_unlinked_application_notification/);
  assert.match(migration, /CREATE POLICY notifications_deny_client_access/);
  assert.match(migration, /CREATE POLICY notification_preferences_deny_client_access/);
  assert.match(migration, /CREATE EXTENSION IF NOT EXISTS pg_cron/);
  assert.match(migration, /'0 8 \* \* \*'/);
  assert.match(applicationMigration, /SET next_follow_up_at = NULL/);
});
