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

const directory = fileURLToPath(new URL(".", import.meta.url));
const auth = loadTypeScriptModule(`${directory}auth.ts`);
const skills = loadTypeScriptModule(`${directory}skill.ts`);
const notifications = loadTypeScriptModule(`${directory}notification.ts`, {
  "@/lib/notifications/preferences": { ALLOWED_REMINDER_DAYS: [0, 1, 3, 7, 14, 30] },
});

test("signup validation retains required-field messages after the Zod 4 migration", () => {
  const result = auth.signupSchema.safeParse({
    fullName: "Alex Example",
    email: "alex@example.com",
    password: "SecurePass1!",
    confirmPassword: "SecurePass1!",
    country: "India",
    city: "Pune",
    acceptTerms: true,
  });

  assert.equal(result.success, false);
  assert.equal(
    result.error.issues.find((issue) => issue.path.join(".") === "ageRange")?.message,
    "Please select your age range."
  );
});

test("skill validation retains required enum messages and mutual-exclusion rules", () => {
  const missingEnums = skills.createUserSkillSchema.safeParse({ customSkillName: "TypeScript" });
  assert.equal(missingEnums.success, false);
  assert.equal(
    missingEnums.error.issues.find((issue) => issue.path.join(".") === "proficiencyLevel")?.message,
    "Please select a proficiency level."
  );
  assert.equal(
    missingEnums.error.issues.find((issue) => issue.path.join(".") === "skillType")?.message,
    "Please select Strength or Interested."
  );

  const mutuallyExclusive = skills.createUserSkillSchema.safeParse({
    skillId: "9b53cc26-e7e6-40a4-bab1-98c6ce43a9bb",
    customSkillName: "TypeScript",
    proficiencyLevel: "Advanced",
    skillType: "Strength",
    yearsOfExperience: 3,
  });
  assert.equal(mutuallyExclusive.success, false);
  assert.equal(mutuallyExclusive.error.issues[0]?.message, "Provide either a catalogue skill or a custom skill name, not both.");
});

test("notification query keeps defaults and transforms while rejecting invalid booleans", () => {
  assert.deepEqual(notifications.notificationListQuerySchema.parse({}), {
    limit: 20,
    offset: 0,
    unreadOnly: false,
  });
  assert.deepEqual(notifications.notificationListQuerySchema.parse({ unreadOnly: "true" }).unreadOnly, true);
  assert.equal(notifications.notificationListQuerySchema.safeParse({ unreadOnly: "yes" }).success, false);
});

