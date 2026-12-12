import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";

const routePath = fileURLToPath(new URL("./[id]/evaluate/route.ts", import.meta.url));
const validationPath = fileURLToPath(new URL("../../../lib/validations/interview.ts", import.meta.url));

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

const validation = loadTypeScriptModule(validationPath);
const uuid = "11111111-1111-4111-8111-111111111111";
const questionId = "22222222-2222-4222-8222-222222222222";
const savedAnswerText = "I organized the project and kept the team aligned.";
const expectedEvaluation = {
  relevance: 7,
  clarity: 8,
  technicalAccuracy: null,
  communication: 7,
  overallScore: 7.3,
  strengths: [],
  areasForImprovement: ["Add a specific example."],
  suggestedAnswer: "A clearer version of the answer.",
};

function setupRoute(evaluate) {
  const database = {
    question: {
      id: questionId,
      session_id: uuid,
      question_text: "Describe how you work with a team.",
      question_type: "behavioral",
      evaluation_criteria: [],
    },
    answer: {
      id: "33333333-3333-4333-8333-333333333333",
      question_id: questionId,
      session_id: uuid,
      answer_text: savedAnswerText,
      answered_at: "2026-12-08T00:00:00.000Z",
      evaluation: null,
      score: null,
    },
  };
  const session = { id: uuid, status: "in_progress", interview_type: "behavioral" };

  class Query {
    constructor(table) {
      this.table = table;
      this.filters = [];
      this.updates = null;
    }

    select() { return this; }
    update(values) { this.updates = values; return this; }
    eq(field, value) { this.filters.push([field, value]); return this; }
    is(field, value) { this.filters.push([field, value]); return this; }

    async maybeSingle() {
      const row = database[this.table === "interview_questions" ? "question" : "answer"];
      const matches = this.filters.every(([field, value]) => row[field] === value);
      if (!matches) return { data: null, error: null };
      if (this.updates) Object.assign(row, this.updates);
      return { data: this.updates ? { evaluation: row.evaluation, score: row.score } : row, error: null };
    }
  }

  const mocks = {
    "next/server": {
      NextResponse: {
        json: (body, options = {}) => ({ body, status: options.status ?? 200 }),
      },
    },
    "@/lib/server/verify-firebase-token": {
      AuthVerificationError: class AuthVerificationError extends Error {},
      verifyFirebaseToken: async () => ({ uid: "test-user" }),
    },
    "@/lib/supabase/admin": {
      getSupabaseAdmin: () => ({ from: (table) => new Query(table) }),
    },
    "@/lib/interview/ai": { evaluateInterviewAnswer: evaluate },
    "@/lib/interview/ownership": {
      getOwnedInterviewSession: async () => ({ session, error: null }),
    },
    "@/lib/interview/request": {
      isInterviewAiRateLimited: () => false,
      readJsonBody: async (request) => request.body,
      RequestBodyError: class RequestBodyError extends Error {},
    },
    "@/lib/validations/interview": validation,
  };

  return {
    POST: loadTypeScriptModule(routePath, mocks).POST,
    database,
  };
}

async function postEvaluate(POST) {
  return POST(
    { body: { questionId } },
    { params: Promise.resolve({ id: uuid }) }
  );
}

test("persists a successful evaluation without changing the saved answer", async () => {
  const { POST, database } = setupRoute(async () => expectedEvaluation);
  const response = await postEvaluate(POST);

  assert.equal(response.status, 200);
  assert.equal(response.body.reused, false);
  assert.deepEqual(response.body.evaluation, expectedEvaluation);
  assert.equal(response.body.score, expectedEvaluation.overallScore);
  assert.equal(database.answer.answer_text, savedAnswerText);
  assert.deepEqual(database.answer.evaluation, expectedEvaluation);
});

test("keeps the submitted answer and permits retry after evaluation failure", async () => {
  let attempts = 0;
  const { POST, database } = setupRoute(async () => {
    attempts += 1;
    if (attempts === 1) throw new Error("temporary provider failure");
    return expectedEvaluation;
  });
  const originalConsoleError = console.error;
  console.error = () => {};
  try {
    const failed = await postEvaluate(POST);
    assert.equal(failed.status, 502);
    assert.equal(database.answer.answer_text, savedAnswerText);
    assert.equal(database.answer.evaluation, null);

    const retried = await postEvaluate(POST);
    assert.equal(retried.status, 200);
    assert.equal(retried.body.reused, false);
    assert.equal(database.answer.answer_text, savedAnswerText);
    assert.deepEqual(database.answer.evaluation, expectedEvaluation);
    assert.equal(attempts, 2);
  } finally {
    console.error = originalConsoleError;
  }
});

test("logs nested validation details without logging the saved answer", async () => {
  const { POST, database } = setupRoute(async () => {
    throw new validation.InterviewEvaluationResponseError("invalid_schema", [{
      code: "too_big",
      path: ["areasForImprovement", 0],
      message: "personal provider payload should never be logged",
      maximumLength: 500,
      expectedType: null,
      receivedType: null,
    }]);
  });
  const logged = [];
  const originalConsoleError = console.error;
  console.error = (...values) => logged.push(values.join(" "));
  try {
    const response = await postEvaluate(POST);
    const diagnostic = logged.join("\n");
    assert.equal(response.status, 502);
    assert.match(diagnostic, /areasForImprovement\.0/);
    assert.match(diagnostic, /too_big/);
    assert.match(diagnostic, /500/);
    assert.match(diagnostic, /expectedType/);
    assert.match(diagnostic, /receivedType/);
    assert.doesNotMatch(diagnostic, /personal provider payload/);
    assert.doesNotMatch(diagnostic, new RegExp(savedAnswerText));
    assert.equal(database.answer.answer_text, savedAnswerText);
    assert.equal(database.answer.evaluation, null);
  } finally {
    console.error = originalConsoleError;
  }
});
