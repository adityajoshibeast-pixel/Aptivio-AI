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
  const mockRequire = (name) => {
    if (Object.hasOwn(mocks, name)) return mocks[name];
    return defaultRequire(name);
  };
  new Function("require", "module", "exports", compiled)(
    mockRequire,
    loadedModule,
    loadedModule.exports
  );
  return loadedModule.exports;
}

class FakeConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = "FirebaseAdminConfigError";
  }
}

function makeRequest(authHeader) {
  return {
    headers: {
      get: (name) => (name.toLowerCase() === "authorization" ? authHeader : null),
    },
  };
}

test("verifyFirebaseToken accepts valid token and rejects missing, malformed, expired, and invalid tokens", async () => {
  const mod = loadTs("./verify-firebase-token.ts", {
    "@/lib/firebase-admin": {
      FirebaseAdminConfigError: FakeConfigError,
      getFirebaseAdminAuth: () => ({
        verifyIdToken: async (token) => {
          if (token === "valid-token") {
            return {
              uid: "user-123",
              email: "user@example.com",
              name: "Test User",
              email_verified: true,
            };
          }
          const err = new Error("bad token");
          err.code = token === "expired-token" ? "auth/id-token-expired" : "auth/invalid-id-token";
          throw err;
        },
      }),
    },
  });

  // Valid token
  const user = await mod.verifyFirebaseToken(makeRequest("Bearer valid-token"));
  assert.deepEqual(user, {
    uid: "user-123",
    email: "user@example.com",
    name: "Test User",
    emailVerified: true,
  });

  // Missing header
  await assert.rejects(
    () => mod.verifyFirebaseToken(makeRequest(null)),
    (err) => err instanceof mod.AuthVerificationError && err.status === 401
  );

  // Empty bearer
  await assert.rejects(
    () => mod.verifyFirebaseToken(makeRequest("Bearer   ")),
    (err) => err instanceof mod.AuthVerificationError && err.status === 401
  );

  // Expired token
  await assert.rejects(
    () => mod.verifyFirebaseToken(makeRequest("Bearer expired-token")),
    (err) => err instanceof mod.AuthVerificationError && err.status === 401
  );

  // Invalid token
  await assert.rejects(
    () => mod.verifyFirebaseToken(makeRequest("Bearer tampered")),
    (err) => err instanceof mod.AuthVerificationError && err.status === 401
  );
});

test("verifyFirebaseToken surfaces Admin config failures as 503 instead of masking as 401", async () => {
  const mod = loadTs("./verify-firebase-token.ts", {
    "@/lib/firebase-admin": {
      FirebaseAdminConfigError: FakeConfigError,
      getFirebaseAdminAuth: () => {
        throw new FakeConfigError("Firebase Admin credentials are missing.");
      },
    },
  });

  await assert.rejects(
    () => mod.verifyFirebaseToken(makeRequest("Bearer any-token")),
    (err) =>
      err instanceof mod.AuthVerificationError &&
      err.status === 503 &&
      /not properly configured/i.test(err.message)
  );
});

test("authorizedFetch waits for authStateReady and retries exactly once with force-refresh on 401", async () => {
  const getIdTokenCalls = [];
  let readyAwaited = false;
  let fetchCalls = 0;

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, options) => {
    fetchCalls += 1;
    const auth = options.headers.get("Authorization");
    if (auth === "Bearer stale-token") {
      return new Response(JSON.stringify({ error: "Invalid or expired authentication token." }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  try {
    const mod = loadTs("../api-client.ts", {
      "@/lib/firebase": {
        getFirebaseAuth: () => ({
          authStateReady: async () => {
            readyAwaited = true;
          },
          currentUser: {
            getIdToken: async (forceRefresh) => {
              getIdTokenCalls.push(Boolean(forceRefresh));
              return forceRefresh ? "fresh-token" : "stale-token";
            },
          },
        }),
      },
    });

    const result = await mod.authorizedFetch("/api/profile");
    assert.deepEqual(result, { ok: true });
    assert.equal(readyAwaited, true);
    assert.deepEqual(getIdTokenCalls, [false, true]);
    assert.equal(fetchCalls, 2);

    // Ensure repeated 401 stops after 1 retry (no infinite loop)
    fetchCalls = 0;
    getIdTokenCalls.length = 0;
    globalThis.fetch = async () => {
      fetchCalls += 1;
      return new Response(JSON.stringify({ error: "Still unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    };

    await assert.rejects(
      () => mod.authorizedFetch("/api/profile"),
      (err) => err instanceof mod.ApiError && err.status === 401
    );
    assert.equal(fetchCalls, 2);
    assert.deepEqual(getIdTokenCalls, [false, true]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("normalizePrivateKey handles quotes, trailing commas, escaped and double-escaped newlines", () => {
  const adminMod = loadTs("../firebase-admin.ts");

  const withQuotesCommaEscaped = '"-----BEGIN PRIVATE KEY-----\\nABC\\n-----END PRIVATE KEY-----\\n",';
  const r1 = adminMod.normalizePrivateKey(withQuotesCommaEscaped);
  assert.equal(r1.meta.hadTrailingComma, true);
  assert.equal(r1.meta.hadSurroundingQuotes, true);
  assert.equal(r1.meta.hadEscapedNewline, true);
  assert.equal(r1.meta.hasBeginMarker, true);
  assert.equal(r1.meta.hasEndMarker, true);
  assert.equal(r1.meta.lineCount, 3);

  const doubleEscaped = "-----BEGIN PRIVATE KEY-----\\\\nXYZ\\\\n-----END PRIVATE KEY-----\\\\n";
  const r2 = adminMod.normalizePrivateKey(doubleEscaped);
  assert.equal(r2.meta.hadDoubleEscapedNewline, true);
  assert.equal(r2.meta.hasBeginMarker, true);
  assert.equal(r2.meta.hasEndMarker, true);
  assert.equal(r2.meta.lineCount, 3);
});
