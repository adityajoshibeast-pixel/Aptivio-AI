import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";

const source = readFileSync(fileURLToPath(new URL("./login-form.tsx", import.meta.url)), "utf8");

// The reset dialog lives inside the login form. These guards cover two defects
// found during browser QA:
// 1. The reset form lacked `noValidate`, so the browser's native email check
//    blocked submission before the inline "Please enter a valid email address."
//    message could render.
// 2. The dialog kept the previous email and success/error feedback after being
//    closed and reopened.
test("password reset form renders its own inline validation instead of native browser validation", () => {
  const resetForm = source.match(/<form onSubmit=\{handleResetSubmit\}[^>]*>/);
  assert.ok(resetForm, "reset form should exist");
  assert.match(resetForm[0], /\bnoValidate\b/);
});

test("password reset dialog clears its one-off state when it opens or closes", () => {
  const dialog = source.match(/<Dialog[\s\S]*?onOpenChange=\{\(\) => \{[\s\S]*?\}\}[\s\S]*?>/);
  assert.ok(dialog, "reset dialog should define an onOpenChange handler");
  assert.match(dialog[0], /setResetEmail\(""\)/);
  assert.match(dialog[0], /setResetFeedback\(null\)/);
});
