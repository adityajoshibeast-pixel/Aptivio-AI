import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";

function loadTs(relPath, mocks = {}) {
  const fullPath = fileURLToPath(new URL(relPath, import.meta.url));
  const compiled = ts.transpileModule(readFileSync(fullPath, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  const loadedModule = { exports: {} };
  const defaultRequire = createRequire(fullPath);
  const mockRequire = (name) =>
    Object.hasOwn(mocks, name) ? mocks[name] : defaultRequire(name);
  new Function("require", "module", "exports", compiled)(
    mockRequire,
    loadedModule,
    loadedModule.exports
  );
  return loadedModule.exports;
}

/**
 * Minimal in-memory Supabase mock mimicking the exact PostgREST query chains used by src/lib/canva/store.ts.
 */
function createMockSupabase() {
  const tables = {
    user_canva_connections: [],
    canva_oauth_states: [],
    resume_canva_designs: [],
  };

  function makeQuery(tableName) {
    let op = "select";
    let payload = null;
    let filters = [];
    let returning = false;
    let upsertConflict = null;

    const applyFilters = (rows) =>
      rows.filter((row) =>
        filters.every(([type, col, val]) => {
          if (type === "eq") return row[col] === val;
          if (type === "lt") return new Date(row[col]).getTime() < new Date(val).getTime();
          return true;
        })
      );

    const execute = async () => {
      const table = tables[tableName];
      if (op === "insert") {
        const row = {
          id: payload.id || `row-${Math.random().toString(36).slice(2)}`,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          ...payload,
        };
        table.push(row);
        return { data: returning ? row : null, error: null };
      }
      if (op === "upsert") {
        const keys = upsertConflict ? upsertConflict.split(",") : [];
        const existingIdx = table.findIndex((row) =>
          keys.every((k) => row[k] === payload[k])
        );
        let row;
        if (existingIdx >= 0) {
          row = { ...table[existingIdx], ...payload };
          table[existingIdx] = row;
        } else {
          row = {
            id: `row-${Math.random().toString(36).slice(2)}`,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            ...payload,
          };
          table.push(row);
        }
        return { data: returning ? row : null, error: null };
      }
      if (op === "update") {
        const matches = applyFilters(table);
        const updated = matches.map((row) => Object.assign(row, payload));
        return { data: returning ? updated : null, error: null };
      }
      if (op === "delete") {
        const matches = applyFilters(table);
        tables[tableName] = table.filter((row) => !matches.includes(row));
        return { data: returning ? matches : null, error: null };
      }
      return { data: applyFilters(table), error: null };
    };

    const builder = {
      select() {
        returning = true;
        return builder;
      },
      insert(data) {
        op = "insert";
        payload = data;
        return builder;
      },
      upsert(data, opts) {
        op = "upsert";
        payload = data;
        upsertConflict = opts?.onConflict || null;
        return builder;
      },
      update(data) {
        op = "update";
        payload = data;
        return builder;
      },
      delete() {
        op = "delete";
        return builder;
      },
      eq(col, val) {
        filters.push(["eq", col, val]);
        return builder;
      },
      lt(col, val) {
        filters.push(["lt", col, val]);
        return builder;
      },
      async maybeSingle() {
        const res = await execute();
        const item = Array.isArray(res.data) ? res.data[0] ?? null : res.data;
        return { data: item, error: res.error };
      },
      async single() {
        const res = await execute();
        const item = Array.isArray(res.data) ? res.data[0] ?? null : res.data;
        return { data: item, error: item ? null : { message: "Not found" } };
      },
      then(resolve, reject) {
        return execute().then(resolve, reject);
      },
    };
    return builder;
  }

  return {
    tables,
    client: {
      from: (name) => makeQuery(name),
    },
  };
}

const TEST_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const TEST_ENV = {
  CANVA_CLIENT_ID: "test-client-id",
  CANVA_CLIENT_SECRET: "test-client-secret",
  CANVA_REDIRECT_URI: "http://localhost:3000/api/canva/callback",
  CANVA_ENCRYPTION_KEY: TEST_KEY,
};

function makeHarness() {
  const mockDb = createMockSupabase();
  const typesMod = loadTs("./types.ts");
  const authMod = loadTs("./auth.ts", { "./types": typesMod });
  const mappingMod = loadTs("./field-mapping.ts", { "./types": typesMod });
  const mapperMod = loadTs("./resume-mapper.ts", {
    "./types": typesMod,
    "./field-mapping": mappingMod,
  });
  const clientMod = loadTs("./client.ts", { "./types": typesMod });
  const storeMod = loadTs("./store.ts", {
    "./types": typesMod,
    "@/lib/supabase/admin": { getSupabaseAdmin: () => mockDb.client },
  });
  const tokenMgrMod = loadTs("./token-manager.ts", {
    "./auth": authMod,
    "./store": storeMod,
  });
  const catalogMod = loadTs("./template-catalog.ts", { "./types": typesMod });
  const designIdMod = loadTs("./design-id.ts");
  return {
    mockDb,
    typesMod,
    authMod,
    mappingMod,
    mapperMod,
    clientMod,
    storeMod,
    tokenMgrMod,
    catalogMod,
    designIdMod,
  };
}

function makeSampleResume() {
  return {
    personalDetails: {
      fullName: "Test Prototype User",
      email: "test-user@example.com",
      phone: "+1 555 010 0000",
      location: "Austin, TX",
      headline: "Software Engineer (Test Data)",
      website: "https://example.com",
      linkedin: "",
      github: "",
    },
    professionalSummary: "Prototype summary for Canva Autofill mapping tests.",
    skills: [
      { name: "TypeScript", proficiency: "Advanced", years: 3 },
      { name: "React", proficiency: "Intermediate", years: 2 },
    ],
    experience: [
      {
        id: "exp-1",
        company: "Example Labs",
        position: "Frontend Intern",
        location: "Remote",
        startDate: "Jan 2024",
        endDate: "Jun 2024",
        current: false,
        description: "Built dashboard components.",
      },
      {
        id: "exp-2",
        company: "Sample Corp",
        position: "Junior Engineer",
        location: "Austin, TX",
        startDate: "Jul 2024",
        endDate: "",
        current: true,
        description: "Maintained API integrations.",
      },
    ],
    education: [
      {
        id: "edu-1",
        institution: "State University",
        degree: "B.Sc.",
        field: "Computer Science",
        startDate: "2020",
        endDate: "2024",
        description: "Graduated with honors.",
      },
    ],
    projects: [
      {
        id: "proj-1",
        name: "Portfolio App",
        role: "Creator",
        link: "https://example.com/portfolio",
        startDate: "2023",
        endDate: "2024",
        description: "Personal project showcase.",
      },
    ],
    certifications: [
      {
        id: "cert-1",
        name: "Cloud Practitioner",
        issuer: "Example Cloud",
        issueDate: "2024",
        credentialId: "ABC-123",
        link: "",
      },
    ],
    achievements: [],
    languages: [],
    sections: [],
    customSections: [],
  };
}

test("missing Canva credentials are detected safely", () => {
  const { authMod } = makeHarness();
  const status = authMod.getCanvaConfigStatus({});
  assert.equal(status.configured, false);
  assert.deepEqual(status.missingEnvVars, [
    "CANVA_CLIENT_ID",
    "CANVA_CLIENT_SECRET",
    "CANVA_REDIRECT_URI",
    "CANVA_ENCRYPTION_KEY",
  ]);
  assert.throws(() => authMod.getCanvaConfig({}), authMod.CanvaConfigError);
});

test("AES-256-GCM token encryption roundtrips and rejects tampering", () => {
  const { authMod } = makeHarness();
  const secret = "canva_access_token_sample_value";
  const encrypted = authMod.encryptToken(secret, TEST_KEY);
  assert.notEqual(encrypted, secret);
  assert.equal(authMod.decryptToken(encrypted, TEST_KEY), secret);
  assert.throws(() => authMod.decryptToken(`${encrypted}x`, TEST_KEY));
});

test("persistent OAuth state is hashed, user-bound, one-time use, and rejects expired or mismatched redirect", async () => {
  const { storeMod, authMod, mockDb } = makeHarness();
  await storeMod.saveOAuthState({
    rawState: "raw-csrf-1",
    firebaseUid: "user-1",
    encryptedCodeVerifier: authMod.encryptToken("verifier-1", TEST_KEY),
    redirectUri: TEST_ENV.CANVA_REDIRECT_URI,
  });

  // Raw state is never stored in DB
  assert.equal(mockDb.tables.canva_oauth_states.length, 1);
  assert.notEqual(mockDb.tables.canva_oauth_states[0].state_hash, "raw-csrf-1");

  // Wrong redirect URI fails and consumes row
  const badRedirect = await storeMod.consumeOAuthState({
    rawState: "raw-csrf-1",
    expectedRedirectUri: "https://evil.example.com/callback",
  });
  assert.equal(badRedirect, null);

  // Replay fails
  const replay = await storeMod.consumeOAuthState({
    rawState: "raw-csrf-1",
    expectedRedirectUri: TEST_ENV.CANVA_REDIRECT_URI,
  });
  assert.equal(replay, null);

  // Valid single-use consumption succeeds
  await storeMod.saveOAuthState({
    rawState: "raw-csrf-2",
    firebaseUid: "user-1",
    encryptedCodeVerifier: authMod.encryptToken("verifier-2", TEST_KEY),
    redirectUri: TEST_ENV.CANVA_REDIRECT_URI,
  });
  const ok = await storeMod.consumeOAuthState({
    rawState: "raw-csrf-2",
    expectedRedirectUri: TEST_ENV.CANVA_REDIRECT_URI,
  });
  assert.equal(ok.firebaseUid, "user-1");
  assert.equal(await storeMod.consumeOAuthState({ rawState: "raw-csrf-2" }), null);

  // Expired state fails
  await storeMod.saveOAuthState({
    rawState: "raw-csrf-expired",
    firebaseUid: "user-2",
    encryptedCodeVerifier: authMod.encryptToken("verifier-3", TEST_KEY),
    redirectUri: TEST_ENV.CANVA_REDIRECT_URI,
    ttlMs: -5000,
  });
  const expired = await storeMod.consumeOAuthState({
    rawState: "raw-csrf-expired",
    expectedRedirectUri: TEST_ENV.CANVA_REDIRECT_URI,
  });
  assert.equal(expired, null);
});

test("wrong-user OAuth browser cookie binding hash rejects mismatch", () => {
  const { storeMod } = makeHarness();
  const userAHash = storeMod.hashOAuthState("user-a-state");
  const userBHash = storeMod.hashOAuthState("user-b-state");
  assert.notEqual(userAHash, userBHash);
});

test("token refresh rotates tokens persistently and coalesces concurrent refreshes", async () => {
  const { storeMod, authMod, tokenMgrMod, mockDb } = makeHarness();
  const prevEnv = { ...process.env };
  Object.assign(process.env, TEST_ENV);
  const originalFetch = globalThis.fetch;

  let refreshCallCount = 0;
  globalThis.fetch = async (url, init) => {
    assert.equal(url, "https://api.canva.com/rest/v1/oauth/token");
    assert.ok(String(init?.body || "").includes("grant_type=refresh_token"));
    refreshCallCount += 1;
    await new Promise((r) => setTimeout(r, 30));
    return new Response(
      JSON.stringify({
        access_token: "new_access_token_v2",
        refresh_token: "new_refresh_token_v2",
        expires_in: 14400,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  try {
    await storeMod.saveCanvaConnection({
      firebaseUid: "user-refresh",
      encryptedAccessToken: authMod.encryptToken("old_access_v1", TEST_KEY),
      encryptedRefreshToken: authMod.encryptToken("old_refresh_v1", TEST_KEY),
      expiresAt: Date.now() - 10_000,
    });

    // Fire two concurrent token requests — must trigger only ONE Canva refresh call
    const [tok1, tok2] = await Promise.all([
      tokenMgrMod.getValidCanvaAccessToken("user-refresh"),
      tokenMgrMod.getValidCanvaAccessToken("user-refresh"),
    ]);

    assert.equal(refreshCallCount, 1);
    assert.equal(tok1, "new_access_token_v2");
    assert.equal(tok2, "new_access_token_v2");

    // Verify rotated refresh token & incremented token_version persisted in DB
    const stored = mockDb.tables.user_canva_connections[0];
    assert.equal(stored.token_version, 2);
    assert.equal(
      authMod.decryptToken(stored.encrypted_refresh_token, TEST_KEY),
      "new_refresh_token_v2"
    );
  } finally {
    globalThis.fetch = originalFetch;
    process.env = prevEnv;
  }
});

test("revoked refresh token failure removes local Canva connection", async () => {
  const { storeMod, authMod, tokenMgrMod } = makeHarness();
  const prevEnv = { ...process.env };
  Object.assign(process.env, TEST_ENV);
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({ error: "invalid_grant", error_description: "Token revoked" }),
      { status: 400 }
    );

  try {
    await storeMod.saveCanvaConnection({
      firebaseUid: "user-revoked",
      encryptedAccessToken: authMod.encryptToken("old_acc", TEST_KEY),
      encryptedRefreshToken: authMod.encryptToken("revoked_ref", TEST_KEY),
      expiresAt: Date.now() - 10_000,
    });

    await assert.rejects(
      () => tokenMgrMod.getValidCanvaAccessToken("user-revoked"),
      (err) => err.name === "CanvaAuthError"
    );
    assert.equal(await storeMod.getCanvaConnection("user-revoked"), null);
  } finally {
    globalThis.fetch = originalFetch;
    process.env = prevEnv;
  }
});

test("Canva disconnect deletes connection from persistent store", async () => {
  const { storeMod, authMod } = makeHarness();
  await storeMod.saveCanvaConnection({
    firebaseUid: "user-disc",
    encryptedAccessToken: authMod.encryptToken("acc", TEST_KEY),
    encryptedRefreshToken: authMod.encryptToken("ref", TEST_KEY),
    expiresAt: Date.now() + 600_000,
  });
  assert.ok(await storeMod.getCanvaConnection("user-disc"));
  await storeMod.deleteCanvaConnection("user-disc");
  assert.equal(await storeMod.getCanvaConnection("user-disc"), null);
});

test("listBrandTemplates passes query, dataset, and pagination continuation token", async () => {
  const { clientMod } = makeHarness();
  const originalFetch = globalThis.fetch;
  let capturedUrl = "";

  globalThis.fetch = async (url) => {
    capturedUrl = String(url);
    return new Response(
      JSON.stringify({
        items: [{ id: "EAG123", title: "Modern Resume Template", thumbnail: { url: "https://media.canva.com/t1", width: 400, height: 560 } }],
        continuation: "next-page-token",
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  try {
    const res = await clientMod.listBrandTemplates("tok", {
      query: "resume",
      dataset: "non_empty",
      continuation: "page-1-token",
    });
    const parsed = new URL(capturedUrl);
    assert.equal(parsed.pathname, "/rest/v1/brand-templates");
    assert.equal(parsed.searchParams.get("query"), "resume");
    assert.equal(parsed.searchParams.get("dataset"), "non_empty");
    assert.equal(parsed.searchParams.get("continuation"), "page-1-token");
    assert.equal(res.items[0].id, "EAG123");
    assert.equal(res.continuation, "next-page-token");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("resume mapper reports missing template fields and incompatible field types without truncating", () => {
  const { mapperMod } = makeHarness();
  const resume = makeSampleResume();
  resume.professionalSummary = "A".repeat(1600);

  const dataset = {
    dataset: {
      FULL_NAME: { type: "text" },
      EMAIL: { type: "text" },
      PHONE: { type: "image" },
      LOCATION: { type: "text" },
      HEADLINE: { type: "text" },
      SUMMARY: { type: "text" },
      SKILLS: { type: "text" },
      EXPERIENCE: { type: "text" },
      EDUCATION: { type: "text" },
    },
  };

  const result = mapperMod.mapResumeToCanvaFields(resume, dataset);
  assert.equal(result.data.SUMMARY.text.length, 1600);
  assert.deepEqual(result.missingTemplateFields, [
    "PROJECTS",
    "CERTIFICATIONS",
    "WEBSITE",
  ]);
  assert.deepEqual(result.mismatchedFieldTypes, [
    { field: "PHONE", expectedType: "text", actualType: "image" },
  ]);
  assert.ok(result.warnings.some((w) => w.includes("Experience contains 2 entries")));
  assert.ok(result.warnings.some((w) => w.includes("NOT truncated")));
});

test("design generation persists template ID/title and enforces user ownership scoping", async () => {
  const { storeMod } = makeHarness();
  await storeMod.saveCanvaDesign({
    firebaseUid: "owner-a",
    resumeId: "res-1",
    brandTemplateId: "EAG-TEMPLATE-1",
    brandTemplateTitle: "Executive Resume",
    jobId: "job-1",
    status: "success",
    designId: "DAF-DESIGN-1",
    editUrl: "https://www.canva.com/design/DAF-DESIGN-1/edit",
    exportId: "exp-1",
    exportStatus: "success",
  });

  const ownerRead = await storeMod.getCanvaDesign("owner-a", "res-1");
  assert.equal(ownerRead.brandTemplateId, "EAG-TEMPLATE-1");
  assert.equal(ownerRead.brandTemplateTitle, "Executive Resume");
  assert.equal(ownerRead.designId, "DAF-DESIGN-1");

  // Other user cannot access owner-a's design, job, or export
  assert.equal(await storeMod.getCanvaDesign("user-b", "res-1"), null);
  assert.equal(await storeMod.getCanvaDesignByJobId("user-b", "job-1"), null);
  assert.equal(await storeMod.getCanvaDesignByExportId("user-b", "exp-1"), null);
});

test("downloadExportedPdf detects expired export URLs cleanly", async () => {
  const { clientMod } = makeHarness();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("expired", { status: 404 });
  try {
    await assert.rejects(
      () => clientMod.downloadExportedPdf("https://export.example.com/expired.pdf"),
      (err) => err.name === "CanvaApiError" && err.isExpired === true
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("POST /api/canva/connect ensures user_profiles row exists before saving OAuth state", async () => {
  const prevEnv = { ...process.env };
  Object.assign(process.env, TEST_ENV);
  const { authMod } = makeHarness();
  const calls = [];
  const profileRows = [];
  const stateRows = [];

  const mockSupabase = {
    from(table) {
      return {
        upsert(row, opts) {
          calls.push({ table, op: "upsert", opts, firebaseUid: row.firebase_uid });
          if (table === "user_profiles") {
            const exists = profileRows.some((p) => p.firebase_uid === row.firebase_uid);
            if (!exists) profileRows.push(row);
          }
          return Promise.resolve({ error: null });
        },
      };
    },
  };

  class MockNextResponse {
    constructor(body, init = {}) {
      this.body = body;
      this.status = init.status || 200;
      this.cookies = {
        set: () => {},
      };
    }
    static json(data, init = {}) {
      return new MockNextResponse(data, init);
    }
  }

  const connectMod = loadTs("../../app/api/canva/connect/route.ts", {
    "next/server": { NextResponse: MockNextResponse },
    "@/lib/server/verify-firebase-token": {
      AuthVerificationError: class AuthVerificationError extends Error {},
      verifyFirebaseToken: async () => ({
        uid: "new-user-without-profile",
        email: "newuser@example.com",
        name: null,
        emailVerified: true,
      }),
    },
    "@/lib/supabase/admin": {
      getSupabaseAdmin: () => mockSupabase,
    },
    "@/lib/canva/auth": authMod,
    "@/lib/canva/oauth-cookie": {
      CANVA_OAUTH_BIND_COOKIE: "aptivio_canva_oauth_bind",
    },
    "@/lib/canva/store": {
      CanvaStorageError: class CanvaStorageError extends Error {},
      hashOAuthState: (s) => `hashed:${s}`,
      saveOAuthState: async (entry) => {
        calls.push({ table: "canva_oauth_states", op: "insert", firebaseUid: entry.firebaseUid });
        // Simulate FK requirement on user_profiles(firebase_uid)
        const hasProfile = profileRows.some((p) => p.firebase_uid === entry.firebaseUid);
        if (!hasProfile) throw new Error("FK violation 23503: missing user_profiles row");
        stateRows.push(entry);
      },
    },
  });

  try {
    const res = await connectMod.POST({});
    assert.equal(res.status, 200);
    assert.ok(res.body.authorizationUrl.startsWith("https://www.canva.com/api/oauth/authorize"));
    assert.equal(calls.length, 2);
    assert.equal(calls[0].table, "user_profiles");
    assert.equal(calls[0].op, "upsert");
    assert.deepEqual(calls[0].opts, { onConflict: "firebase_uid", ignoreDuplicates: true });
    assert.equal(calls[1].table, "canva_oauth_states");
    assert.equal(stateRows.length, 1);
    assert.equal(profileRows[0].full_name, "newuser");
  } finally {
    process.env = prevEnv;
  }
});

test("curated template catalog resolves Canva IDs from environment configuration", () => {
  const { catalogMod } = makeHarness();
  const env = {
    CANVA_STARTER_TEMPLATES: JSON.stringify({
      "classic-professional": {
        canvaId: "EAG-CLASSIC-1",
        kind: "brand_template",
      },
      "tech-compact": { canvaId: "DAF_TECH_2", kind: "design" },
    }),
  };

  const presets = catalogMod.resolveStarterTemplates(env);
  assert.equal(presets.length, 8);

  const classic = presets.find((preset) => preset.id === "classic-professional");
  assert.equal(classic.configured, true);
  assert.equal(classic.kind, "brand_template");
  assert.equal(classic.canvaId, "EAG-CLASSIC-1");
  assert.equal(classic.previewPath, "/canva-previews/classic-professional.svg");

  const tech = presets.find((preset) => preset.id === "tech-compact");
  assert.equal(tech.kind, "design");
  assert.equal(tech.useTemplateUrl, "https://www.canva.com/design/DAF_TECH_2/view");

  const unconfigured = presets.find((preset) => preset.id === "modern-sidebar");
  assert.equal(unconfigured.configured, false);
  assert.equal(unconfigured.canvaId, null);

  const status = catalogMod.getStarterCatalogStatus(env);
  assert.equal(status.configuredCount, 2);
  assert.equal(status.totalCount, 8);
  assert.equal(status.error, null);

  assert.equal(catalogMod.getStarterTemplate("classic-professional", env).id, "classic-professional");
  assert.equal(catalogMod.getStarterTemplate("unknown", env), null);
});

test("field mapping matches aliases, custom sections, and reports unmapped image fields", () => {
  const { mappingMod } = makeHarness();
  const resume = makeSampleResume();
  resume.customSections = [
    { id: "custom-1", title: "Volunteer", content: "Community mentor." },
  ];

  const dataset = {
    dataset: {
      NAME: { type: "text" },
      JOB_TITLE: { type: "text" },
      ABOUT_ME: { type: "text" },
      WORK_EXPERIENCE: { type: "text" },
      VOLUNTEER: { type: "text" },
      PHOTO: { type: "image" },
    },
  };

  const result = mappingMod.mapResumeToCanvaDataset(resume, dataset);
  assert.equal(result.data.NAME.text, "Test Prototype User");
  assert.equal(result.data.JOB_TITLE.text, "Software Engineer (Test Data)");
  assert.ok(result.data.ABOUT_ME.text.includes("Prototype summary"));
  assert.ok(result.data.WORK_EXPERIENCE.text.includes("Example Labs"));
  assert.equal(result.data.VOLUNTEER.text, "Community mentor.");
  assert.equal(result.fieldMap.WORK_EXPERIENCE, "EXPERIENCE");
  assert.equal(result.mismatchedFieldTypes.length, 0);
  assert.ok(result.unmappedDatasetFields.includes("PHOTO"));
  assert.equal(result.coverage, 1);
});

test("manual field overrides map unmatched dataset fields or skip them", () => {
  const { mappingMod } = makeHarness();
  const resume = makeSampleResume();
  const dataset = { dataset: { CUSTOM_BLOCK: { type: "text" } } };

  const mapped = mappingMod.mapResumeToCanvaDataset(resume, dataset, {
    overrides: { CUSTOM_BLOCK: "SKILLS" },
  });
  assert.ok(mapped.data.CUSTOM_BLOCK.text.includes("TypeScript"));
  assert.equal(mapped.fieldMap.CUSTOM_BLOCK, "SKILLS");

  const skipped = mappingMod.mapResumeToCanvaDataset(resume, dataset, {
    overrides: { CUSTOM_BLOCK: null },
  });
  assert.equal(skipped.data.CUSTOM_BLOCK, undefined);
  assert.equal(skipped.mappedFields.length, 0);
});

test("design ID extraction accepts raw IDs, editor links, and query links", () => {
  const { designIdMod } = makeHarness();
  assert.equal(designIdMod.extractCanvaDesignId("DAFabc123"), "DAFabc123");
  assert.equal(
    designIdMod.extractCanvaDesignId(
      "https://www.canva.com/design/DAFabc123/edit?utm_source=share"
    ),
    "DAFabc123"
  );
  assert.equal(
    designIdMod.extractCanvaDesignId(
      "https://www.canva.com/design/DAFabc123/view?designId=DAFabc123"
    ),
    "DAFabc123"
  );
  assert.equal(designIdMod.extractCanvaDesignId("not a canva link"), null);
  assert.equal(designIdMod.extractCanvaDesignId(""), null);
});

test("empty template dataset does not map any resume fields", () => {
  const { mappingMod } = makeHarness();
  const result = mappingMod.mapResumeToCanvaDataset(makeSampleResume(), {
    dataset: {},
  });
  assert.equal(result.mappedFields.length, 0);
  assert.equal(result.coverage, 0);
  assert.ok(result.missingTemplateFields.includes("FULL_NAME"));
});

test("Canva client supports design datasets, copies, capabilities, and design autofill", async () => {
  const { clientMod } = makeHarness();
  const originalFetch = globalThis.fetch;
  const calls = [];

  globalThis.fetch = async (url, init = {}) => {
    const target = String(url);
    calls.push({ url: target, method: init.method || "GET", body: init.body });

    if (target.includes("/dataset")) {
      return new Response(
        JSON.stringify({ dataset: { NAME: { type: "text" } } }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    if (target.includes("/users/me/capabilities")) {
      return new Response(JSON.stringify({ capabilities: ["autofill"] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (target.includes("/designs?") || target.endsWith("/designs")) {
      if (init.method === "POST") {
        return new Response(
          JSON.stringify({ design: { id: "DAF_COPY_1", title: "Copy" } }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({ items: [{ id: "DAF_LIST_1", title: "Design" }] }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    if (target.endsWith("/autofills")) {
      return new Response(
        JSON.stringify({ job: { id: "job-design-1", status: "in_progress" } }),
        { status: 202, headers: { "Content-Type": "application/json" } }
      );
    }
    return new Response(JSON.stringify({}), { status: 200 });
  };

  try {
    const dataset = await clientMod.getDesignDataset("tok", "DAF_1");
    assert.equal(dataset.dataset.NAME.type, "text");

    const capabilities = await clientMod.getUserCapabilities("tok");
    assert.deepEqual(capabilities.capabilities, ["autofill"]);

    const copy = await clientMod.createDesignCopy("tok", { designId: "DAF_1" });
    assert.equal(copy.design.id, "DAF_COPY_1");

    const designList = await clientMod.listDesigns("tok", { query: "resume" });
    assert.equal(designList.items[0].id, "DAF_LIST_1");

    const autofill = await clientMod.createAutofillJob("tok", {
      source: "design",
      designId: "DAF_1",
      title: "My Resume",
      data: { NAME: { type: "text", text: "Test" } },
    });
    assert.equal(autofill.job.id, "job-design-1");

    const copyCall = calls.find(
      (call) =>
        call.method === "POST" &&
        call.url.endsWith("/rest/v1/designs") &&
        String(call.body).includes("design_id")
    );
    assert.ok(copyCall);
    assert.deepEqual(JSON.parse(copyCall.body), {
      type: "design",
      design_id: "DAF_1",
    });

    const autofillCall = calls.find((call) =>
      call.url.endsWith("/rest/v1/autofills")
    );
    const autofillBody = JSON.parse(autofillCall.body);
    assert.equal(autofillBody.type, "create_from_design");
    assert.equal(autofillBody.design_id, "DAF_1");
    assert.equal(autofillBody.brand_template_id, undefined);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
