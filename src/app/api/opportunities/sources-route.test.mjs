import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";

const routePath = fileURLToPath(new URL("./sources/route.ts", import.meta.url));

function loadRoute() {
  const compiled = ts.transpileModule(readFileSync(routePath, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const loadedModule = { exports: {} };
  const defaultRequire = createRequire(routePath);
  class AuthVerificationError extends Error {
    constructor(message, status = 401) {
      super(message);
      this.status = status;
    }
  }
  const mocks = {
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
  };
  const mockRequire = (name) => Object.hasOwn(mocks, name) ? mocks[name] : defaultRequire(name);
  new Function("require", "module", "exports", compiled)(mockRequire, loadedModule, loadedModule.exports);
  return loadedModule.exports;
}

function request(token) {
  const headers = new Headers();
  if (token) headers.set("authorization", `Bearer ${token}`);
  return new Request("http://localhost/api/opportunities/sources", { headers });
}

test("sources endpoint rejects missing and invalid Firebase tokens", async () => {
  const { GET } = loadRoute();
  assert.equal((await GET(request(null))).status, 401);
  assert.equal((await GET(request("invalid"))).status, 401);
});

test("sources endpoint reports active providers and the hard-disabled JobsForce source", async () => {
  const { GET } = loadRoute();
  const response = await GET(request("user-a"));
  assert.equal(response.status, 200);

  const byId = Object.fromEntries(response.body.sources.map((source) => [source.id, source]));
  assert.deepEqual(Object.keys(byId).sort(), ["himalayas", "jobicy", "jobsforce_india"]);
  assert.equal(byId.jobicy.status, "active");
  assert.equal(byId.himalayas.status, "active");
  assert.equal(byId.jobsforce_india.status, "disabled");
  for (const source of Object.values(byId)) {
    assert.ok(source.attributionText.includes("Source:"));
    assert.equal(typeof source.permissions, "string");
  }
});
