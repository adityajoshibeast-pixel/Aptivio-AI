import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";

const validationPath = fileURLToPath(new URL("../validations/interview.ts", import.meta.url));
const compiledValidation = ts.transpileModule(readFileSync(validationPath, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const validationModule = { exports: {} };
new Function("require", "module", "exports", compiledValidation)(
  createRequire(validationPath),
  validationModule,
  validationModule.exports
);
const {
  InterviewEvaluationResponseError,
  parseInterviewEvaluationResponse,
} = validationModule.exports;

const validEvaluation = {
  relevance: 7,
  clarity: 8,
  technicalAccuracy: null,
  communication: 7,
  overallScore: 7.3,
  strengths: ["The answer directly addresses the question."],
  areasForImprovement: ["Add a specific example."],
  suggestedAnswer: "A clearer version of the answer.",
};

test("accepts one or more specific strengths", () => {
  assert.deepEqual(
    parseInterviewEvaluationResponse(JSON.stringify(validEvaluation)).strengths,
    validEvaluation.strengths
  );
  assert.equal(
    parseInterviewEvaluationResponse(JSON.stringify({
      ...validEvaluation,
      strengths: ["Clear structure.", "Relevant detail."],
    })).strengths.length,
    2
  );
});

test("accepts an empty strengths array", () => {
  const parsed = parseInterviewEvaluationResponse(JSON.stringify({
    ...validEvaluation,
    strengths: [],
  }));
  assert.deepEqual(parsed.strengths, []);
});

test("requires suggestedAnswer as a non-empty string and reports types without values", () => {
  assert.equal(parseInterviewEvaluationResponse(JSON.stringify(validEvaluation)).suggestedAnswer,
    validEvaluation.suggestedAnswer);

  const invalidCases = [
    { name: "missing", evaluation: Object.fromEntries(Object.entries(validEvaluation).filter(([key]) => key !== "suggestedAnswer")), received: "undefined" },
    { name: "null", evaluation: { ...validEvaluation, suggestedAnswer: null }, received: "null" },
    { name: "object", evaluation: { ...validEvaluation, suggestedAnswer: { text: "private content" } }, received: "object" },
  ];

  for (const { name, evaluation, received } of invalidCases) {
    assert.throws(
      () => parseInterviewEvaluationResponse(JSON.stringify(evaluation)),
      (error) => {
        assert.equal(error.kind, "invalid_schema", name);
        const issue = error.issues.find((item) => item.path.join(".") === "suggestedAnswer");
        assert.equal(issue.code, "invalid_type");
        assert.equal(issue.expectedType, "string");
        assert.equal(issue.receivedType, received);
        assert.equal(JSON.stringify(issue).includes("private content"), false);
        return true;
      }
    );
  }
});

test("accepts long but valid feedback and rejects over-limit feedback with path and limit", () => {
  const validLongText = "x".repeat(450);
  const parsed = parseInterviewEvaluationResponse(JSON.stringify({
    ...validEvaluation,
    areasForImprovement: [validLongText],
  }));
  assert.equal(parsed.areasForImprovement[0].length, 450);

  assert.throws(
    () => parseInterviewEvaluationResponse(JSON.stringify({
      ...validEvaluation,
      areasForImprovement: ["x".repeat(501)],
    })),
    (error) => {
      assert.equal(error.kind, "invalid_schema");
      assert.ok(error.issues.some((issue) =>
        issue.path.join(".") === "areasForImprovement.0" &&
        issue.code === "too_big" &&
        issue.maximumLength === 500
      ));
      return true;
    }
  );
});

test("rejects malformed JSON without echoing response content", () => {
  assert.throws(
    () => parseInterviewEvaluationResponse('{"strengths":["private answer text"'),
    (error) => {
      assert.ok(error instanceof InterviewEvaluationResponseError);
      assert.equal(error.kind, "malformed_json");
      assert.doesNotMatch(error.message, /private answer text/);
      return true;
    }
  );
});

test("rejects missing required fields and reports only validation locations", () => {
  assert.throws(
    () => parseInterviewEvaluationResponse(JSON.stringify({ strengths: [] })),
    (error) => {
      assert.ok(error instanceof InterviewEvaluationResponseError);
      assert.equal(error.kind, "invalid_schema");
      assert.ok(error.issues.some((issue) => issue.path.includes("overallScore")));
      assert.ok(error.issues.every((issue) => !("input" in issue)));
      return true;
    }
  );
});

test("rejects valid JSON surrounded by non-JSON text", () => {
  assert.throws(
    () => parseInterviewEvaluationResponse(`Result: ${JSON.stringify(validEvaluation)}`),
    (error) => error instanceof InterviewEvaluationResponseError && error.kind === "malformed_json"
  );
});
