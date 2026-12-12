import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";

const routePath = fileURLToPath(new URL("./recommendations/route.ts", import.meta.url));
const matchesFiltersPath = fileURLToPath(new URL("../../../lib/opportunities/matches-filters.ts", import.meta.url));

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
    this.uid = null;
    this.maximum = null;
  }
  select() { return this; }
  eq(field, value) {
    if (field === "firebase_uid") this.uid = value;
    return this;
  }
  limit(value) { this.maximum = value; return this; }
  async maybeSingle() {
    const record = this.database.records[this.uid];
    return { data: record?.profile ?? null, error: null };
  }
  then(resolve, reject) {
    return this.execute().then(resolve, reject);
  }
  async execute() {
    const record = this.database.records[this.uid];
    const skills = record?.skills ?? [];
    return { data: skills.slice(0, this.maximum ?? skills.length), error: null };
  }
}

class FakeDatabase {
  constructor(records) {
    this.records = records;
    this.queriedUids = [];
  }
  from(table) {
    const query = new FakeQuery(this, table);
    const originalEq = query.eq.bind(query);
    query.eq = (field, value) => {
      if (field === "firebase_uid") this.queriedUids.push({ table, uid: value });
      return originalEq(field, value);
    };
    return query;
  }
}

function listing(provider, index, overrides = {}) {
  return {
    provider,
    externalId: `${provider}-${index}`,
    title: `${provider} role ${index}`,
    country: "India",
    location: "India",
    remoteEligibility: "India eligible",
    sourceUrl: `https://${provider}.test/jobs/${index}`,
    applicationUrl: `https://${provider}.test/apply/${index}`,
    attributionText: `Source: ${provider}`,
    ...overrides,
  };
}

function setup(options = {}) {
  const database = new FakeDatabase(options.records ?? {
    "user-a": {
      profile: { country: "India", city: "Pune", headline: "Data Analyst" },
      skills: [
        { custom_skill_name: "TypeScript", skill_id: null, skills: null },
        { custom_skill_name: null, skill_id: "react", skills: { name: "React" } },
      ],
    },
    "user-b": {
      profile: { country: "Germany", city: "Berlin", headline: "Backend Engineer" },
      skills: [{ custom_skill_name: "Go", skill_id: null, skills: null }],
    },
  });
  const adapterCalls = [];
  const adapters = {
    jobicy: {
      search: async (params) => {
        adapterCalls.push(["jobicy", params]);
        if (options.jobicyError) throw new Error("jobicy unavailable");
        return { jobs: options.jobicyJobs ?? [listing("jobicy", 1)] };
      },
    },
    himalayas: {
      search: async (params) => {
        adapterCalls.push(["himalayas", params]);
        if (options.himalayasError) throw new Error("himalayas unavailable");
        return { jobs: options.himalayasJobs ?? [listing("himalayas", 1)] };
      },
    },
    jobsforce_india: {
      search: async () => { throw new Error("JobsForce must never be called"); },
    },
  };
  class AuthVerificationError extends Error {
    constructor(message, status = 401) {
      super(message);
      this.status = status;
    }
  }
  const route = loadTypeScriptModule(routePath, {
    "next/server": { NextResponse: { json: (body, responseOptions = {}) => ({ body, status: responseOptions.status ?? 200 }) } },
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
    "@/lib/opportunities/adapters": { opportunityAdapters: adapters },
    "@/lib/opportunities/matches-filters": loadTypeScriptModule(matchesFiltersPath),
  });
  return { GET: route.GET, database, adapterCalls };
}

function request(token) {
  const headers = new Headers();
  if (token) headers.set("authorization", `Bearer ${token}`);
  return new Request("http://localhost/api/opportunities/recommendations", { headers });
}

test("recommendations reject missing and invalid Firebase tokens without calling providers", async () => {
  const api = setup();
  assert.equal((await api.GET(request(null))).status, 401);
  assert.equal((await api.GET(request("invalid"))).status, 401);
  assert.deepEqual(api.adapterCalls, []);
});

test("recommendations scope profile and skills to the verified UID only", async () => {
  const api = setup();

  const first = await api.GET(request("user-a"));
  const second = await api.GET(request("user-b"));

  assert.deepEqual(api.database.queriedUids, [
    { table: "user_profiles", uid: "user-a" },
    { table: "user_skills", uid: "user-a" },
    { table: "user_profiles", uid: "user-b" },
    { table: "user_skills", uid: "user-b" },
  ]);
  assert.equal(first.body.basedOn.country, "India");
  assert.deepEqual(first.body.basedOn.skills, ["TypeScript", "React"]);
  assert.equal(second.body.basedOn.country, "Germany");
  assert.deepEqual(second.body.basedOn.skills, ["Go"]);
  const firstCall = api.adapterCalls[0][1];
  assert.equal(firstCall.country, "India");
  assert.equal(firstCall.keyword, "TypeScript React");
});

test("recommendations fall back to the profile headline and India when no skills exist", async () => {
  const api = setup({
    records: {
      "user-c": { profile: { country: null, city: null, headline: "Product Designer" }, skills: [] },
    },
  });
  const response = await api.GET(request("user-c"));
  assert.equal(response.body.basedOn.country, "India");
  assert.deepEqual(response.body.basedOn.skills, []);
  assert.equal(api.adapterCalls[0][1].keyword, "Product Designer");
});

test("recommendations drop listings that are not eligible for the profile country", async () => {
  const api = setup({
    jobicyJobs: [
      listing("jobicy", 1, { country: "USA", location: "USA", remoteEligibility: "US only" }),
      listing("jobicy", 2, { country: null, location: "Remote worldwide", remoteEligibility: "Worldwide" }),
      listing("jobicy", 3),
    ],
    himalayasJobs: [
      listing("himalayas", 4, { country: "Germany", location: "Berlin, Germany", remoteEligibility: null }),
    ],
  });
  const response = await api.GET(request("user-a"));
  assert.deepEqual(response.body.jobs.map((job) => job.title), [
    "jobicy role 2",
    "jobicy role 3",
  ]);
});

test("recommendations tolerate one provider failing and cap results at twenty", async () => {
  const jobicyJobs = Array.from({ length: 15 }, (_, index) => listing("jobicy", index));
  const himalayasJobs = Array.from({ length: 15 }, (_, index) => listing("himalayas", index));
  const partial = setup({ jobicyJobs, himalayasError: true });
  const partialResponse = await partial.GET(request("user-a"));
  assert.equal(partialResponse.status, 200);
  assert.equal(partialResponse.body.jobs.length, 15);

  const capped = setup({ jobicyJobs, himalayasJobs });
  const cappedResponse = await capped.GET(request("user-a"));
  assert.equal(cappedResponse.body.jobs.length, 20);
});

test("recommendations never return provider internals on an unexpected database failure", async () => {
  const api = setup();
  api.database.from = () => { throw new Error("connection string leaked"); };
  const response = await api.GET(request("user-a"));
  assert.equal(response.status, 500);
  assert.deepEqual(response.body, { error: "Unexpected error loading recommendations." });
});
