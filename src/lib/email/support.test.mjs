import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

function loadTs(relPath, mocks = {}) {
  const fullPath = fileURLToPath(new URL(relPath, import.meta.url));
  const compiled = ts.transpileModule(readFileSync(fullPath, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;
  const loadedModule = { exports: {} };
  const defaultRequire = createRequire(fullPath);
  const mockRequire = (name) => {
    if (name.endsWith(".css")) return {};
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

const resendMod = loadTs("./resend.ts");
const rateLimitMod = loadTs("./rate-limit.ts");
const validationMod = loadTs("../validations/support.ts");

const NextLinkMock = {
  __esModule: true,
  default: ({ href, children, ...props }) =>
    React.createElement("a", { href, ...props }, children),
};
const PublicPageShellMock = {
  PublicPageShell: ({ children }) => React.createElement("div", { "data-shell": "public" }, children),
};

const privacyPageMod = loadTs("../../app/privacy-policy/page.tsx", {
  "next/link": NextLinkMock,
  "@/components/legal/public-page-shell": PublicPageShellMock,
});
const termsPageMod = loadTs("../../app/terms/page.tsx", {
  "next/link": NextLinkMock,
  "@/components/legal/public-page-shell": PublicPageShellMock,
});

const validPayload = {
  fullName: "Jordan Lee",
  email: "jordan@example.com",
  subject: "Question about Resume Studio export",
  category: "Resume Studio",
  message: "Hi, I need help understanding how multi-page PDF export works.",
};

test("Privacy Policy and Terms pages render cleanly without authentication", () => {
  const privacyHtml = renderToStaticMarkup(React.createElement(privacyPageMod.default));
  assert.match(privacyHtml, /Privacy Policy/);
  assert.match(privacyHtml, /Firebase Authentication/);
  assert.match(privacyHtml, /Supabase/);
  assert.match(privacyHtml, /Groq/);
  assert.match(privacyHtml, /Resend/);
  assert.match(privacyHtml, /not yet persisted to the database/i);

  const termsHtml = renderToStaticMarkup(React.createElement(termsPageMod.default));
  assert.match(termsHtml, /Terms &amp; Conditions/);
  assert.match(termsHtml, /No Guarantee of Outcomes/);
  assert.match(termsHtml, /AI-Generated Content/);
  assert.match(termsHtml, /Limitation of Liability/);
});

test("support validation accepts valid input and rejects invalid emails, missing fields, and oversized text", () => {
  const ok = validationMod.supportSubmissionSchema.safeParse(validPayload);
  assert.equal(ok.success, true);

  assert.equal(
    validationMod.supportSubmissionSchema.safeParse({ ...validPayload, email: "not-an-email" }).success,
    false
  );
  assert.equal(
    validationMod.supportSubmissionSchema.safeParse({ ...validPayload, fullName: "A" }).success,
    false
  );
  assert.equal(
    validationMod.supportSubmissionSchema.safeParse({ ...validPayload, category: "InvalidCat" }).success,
    false
  );
  assert.equal(
    validationMod.supportSubmissionSchema.safeParse({ ...validPayload, message: "short" }).success,
    false
  );
  assert.equal(
    validationMod.supportSubmissionSchema.safeParse({
      ...validPayload,
      message: "x".repeat(validationMod.SUPPORT_LIMITS.messageMax + 1),
    }).success,
    false
  );
});

test("escapeHtml neutralizes HTML injection vectors in support emails", () => {
  const malicious = '<script>alert("xss")</script> & \'test\'';
  const content = resendMod.buildSupportEmailContent({
    fullName: "<b>Mallory</b>",
    email: "mallory@example.com",
    subject: "<img src=x onerror=alert(1)>",
    category: "Other",
    message: malicious,
    submittedAt: "2026-12-12T15:00:00.000Z",
  });

  assert.ok(!content.html.includes("<script>"));
  assert.ok(!content.html.includes("<img src=x"));
  assert.ok(!content.html.includes("<b>Mallory</b>"));
  assert.ok(content.html.includes("&lt;script&gt;"));
  assert.ok(content.html.includes("&amp;"));
  assert.ok(content.html.includes("&#39;test&#39;"));
  assert.ok(content.text.includes("From: <b>Mallory</b> <mallory@example.com>"));
});

test("getResendConfig fails clearly when required environment variables are missing", () => {
  assert.throws(
    () => resendMod.getResendConfig({}),
    (err) => err instanceof resendMod.EmailConfigError && /RESEND_API_KEY/.test(err.message)
  );
  assert.throws(
    () =>
      resendMod.getResendConfig({
        RESEND_API_KEY: "re_test_123",
        SUPPORT_TO_EMAIL: "invalid-email",
        SUPPORT_FROM_EMAIL: "noreply@example.com",
      }),
    (err) => err instanceof resendMod.EmailConfigError && /SUPPORT_TO_EMAIL/.test(err.message)
  );
});

test("sendSupportEmail posts proper payload with reply_to and rejects delivery errors", async () => {
  let capturedUrl = null;
  let capturedOptions = null;

  const result = await resendMod.sendSupportEmail(validPayload, {
    env: {
      RESEND_API_KEY: "re_mock_key",
      SUPPORT_TO_EMAIL: "support@example.org",
      SUPPORT_FROM_EMAIL: "Aptivio Support <noreply@example.org>",
    },
    fetchImpl: async (url, options) => {
      capturedUrl = url;
      capturedOptions = options;
      return new Response(JSON.stringify({ id: "email_123" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });

  assert.equal(result.id, "email_123");
  assert.equal(capturedUrl, "https://api.resend.com/emails");
  const body = JSON.parse(capturedOptions.body);
  assert.equal(body.from, "Aptivio Support <noreply@example.org>");
  assert.deepEqual(body.to, ["support@example.org"]);
  assert.equal(body.reply_to, validPayload.email);
  assert.match(body.subject, /Resume Studio/);
  assert.ok(body.html.includes(validPayload.fullName));
  assert.ok(body.text.includes(validPayload.message));

  // Failed delivery must throw EmailDeliveryError and never fabricate success
  await assert.rejects(
    () =>
      resendMod.sendSupportEmail(validPayload, {
        env: {
          RESEND_API_KEY: "re_mock_key",
          SUPPORT_TO_EMAIL: "support@example.org",
          SUPPORT_FROM_EMAIL: "noreply@example.org",
        },
        fetchImpl: async () =>
          new Response(JSON.stringify({ message: "Domain not verified" }), { status: 403 }),
      }),
    (err) => err instanceof resendMod.EmailDeliveryError
  );
});

test("rate limiting and duplicate submission detection work accurately", () => {
  rateLimitMod.resetSupportRateLimiterForTests();
  const baseTime = 1_700_000_000_000;

  for (let i = 0; i < 5; i += 1) {
    assert.equal(rateLimitMod.isSupportRateLimited("1.2.3.4:a@b.com", baseTime + i * 1000), false);
  }
  assert.equal(rateLimitMod.isSupportRateLimited("1.2.3.4:a@b.com", baseTime + 6000), true);

  const fp = rateLimitMod.createSupportFingerprint(validPayload);
  assert.equal(rateLimitMod.isDuplicateSupportSubmission(fp, baseTime), false);
  rateLimitMod.markSupportSubmissionAccepted(fp, baseTime);
  assert.equal(rateLimitMod.isDuplicateSupportSubmission(fp, baseTime + 30_000), true);
  assert.equal(rateLimitMod.isDuplicateSupportSubmission(fp, baseTime + 180_000), false);
});

test("client support form never references RESEND_API_KEY or server email module", () => {
  const formSrc = readFileSync(
    fileURLToPath(new URL("../../components/support/support-form.tsx", import.meta.url)),
    "utf8"
  );
  assert.ok(!formSrc.includes("RESEND_API_KEY"));
  assert.ok(!formSrc.includes("@/lib/email/resend"));
  assert.ok(!formSrc.includes("SUPPORT_TO_EMAIL"));
  assert.ok(!formSrc.includes("SUPPORT_FROM_EMAIL"));
});
