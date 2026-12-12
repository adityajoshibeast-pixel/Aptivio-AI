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

class MockNextResponse {
  constructor(body, init = {}) {
    this.body = body;
    this.status = init.status || 200;
  }
  static json(data, init = {}) {
    return new MockNextResponse(data, init);
  }
}

class AuthVerificationError extends Error {
  constructor(msg, status = 401) {
    super(msg);
    this.status = status;
  }
}

const VALID_ID = "edade8f1-9c38-4d40-b141-2854d68d7c29";

function createPatchHandler({ ownedResume, updateResult }) {
  const mockSupabase = {
    from() {
      const chain = {
        update() { return chain; },
        eq() { return chain; },
        select() { return chain; },
        async single() { return updateResult; },
      };
      return chain;
    },
  };

  return loadTs("../../app/api/resumes/[id]/route.ts", {
    "next/server": { NextResponse: MockNextResponse },
    "@/lib/server/verify-firebase-token": {
      AuthVerificationError,
      verifyFirebaseToken: async () => ({
        uid: "owner-uid-1",
        email: "owner@example.com",
        name: "Owner",
        emailVerified: true,
      }),
    },
    "@/lib/supabase/admin": { getSupabaseAdmin: () => mockSupabase },
    "@/lib/validations/resume": {
      updateResumeSchema: {
        safeParse: (b) => ({ success: true, data: b }),
      },
    },
    "@/lib/resume/ownership": {
      getOwnedResume: async () => ({ resume: ownedResume, error: null }),
    },
  });
}

test("PATCH /api/resumes/[id] returns actionable 409 when 005 template check constraint rejects update", async () => {
  const origConsoleError = console.error;
  console.error = () => {};
  try {
    const mod = createPatchHandler({
      ownedResume: { id: VALID_ID, firebase_uid: "owner-uid-1", template_id: "modern-professional" },
      updateResult: {
        data: null,
        error: {
          code: "23514",
          message: 'new row for relation "resumes" violates check constraint "resumes_template_id_check"',
        },
      },
    });
    const res = await mod.PATCH(
      { json: async () => ({ templateId: "pure-ats" }) },
      { params: Promise.resolve({ id: VALID_ID }) }
    );
    assert.equal(res.status, 409);
    assert.equal(res.body.code, "TEMPLATE_MIGRATION_REQUIRED");
    assert.ok(res.body.error.includes("005_resume_template_registry.sql"));
  } finally {
    console.error = origConsoleError;
  }
});

test("PATCH /api/resumes/[id] returns 200 on successful update", async () => {
  const updated = { id: VALID_ID, firebase_uid: "owner-uid-1", template_id: "pure-ats", title: "Updated" };
  const mod = createPatchHandler({
    ownedResume: { id: VALID_ID, firebase_uid: "owner-uid-1", template_id: "modern-professional" },
    updateResult: { data: updated, error: null },
  });
  const res = await mod.PATCH(
    { json: async () => ({ templateId: "pure-ats", title: "Updated" }) },
    { params: Promise.resolve({ id: VALID_ID }) }
  );
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.resume, updated);
});

test("PATCH /api/resumes/[id] returns generic 500 on unexpected DB errors without leaking details", async () => {
  const origConsoleError = console.error;
  console.error = () => {};
  try {
    const mod = createPatchHandler({
      ownedResume: { id: VALID_ID, firebase_uid: "owner-uid-1", template_id: "modern-professional" },
      updateResult: {
        data: null,
        error: { code: "XX000", message: "internal secret pg details" },
      },
    });
    const res = await mod.PATCH(
      { json: async () => ({ title: "Updated" }) },
      { params: Promise.resolve({ id: VALID_ID }) }
    );
    assert.equal(res.status, 500);
    assert.equal(res.body.error, "Failed to save resume.");
    assert.equal(JSON.stringify(res.body).includes("secret"), false);
  } finally {
    console.error = origConsoleError;
  }
});

test("PATCH /api/resumes/[id] enforces ownership and returns 404 when not owned", async () => {
  const mod = createPatchHandler({
    ownedResume: null,
    updateResult: { data: null, error: null },
  });
  const res = await mod.PATCH(
    { json: async () => ({ title: "Hijack" }) },
    { params: Promise.resolve({ id: VALID_ID }) }
  );
  assert.equal(res.status, 404);
});
