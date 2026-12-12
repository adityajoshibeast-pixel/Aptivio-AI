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

const contrastMod = loadTs("./contrast.ts");
const registryMod = loadTs("../registry.ts");
const themesMod = loadTs("./themes.ts");
const adapterMod = loadTs("../../../../lib/resume/northstar-adapter.ts");
const pdfMod = loadTs("../../../../lib/resume/pdf.tsx", {
  "@/lib/resume/northstar-adapter": adapterMod,
  "@/features/resume-studio/templates/registry": registryMod,
  "@/features/resume-studio/templates/northstar/themes": themesMod,
  "@/features/resume-studio/templates/northstar/contrast": contrastMod,
});

const VALID_PNG_DATA_URI =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

function makeLongResume(includePhoto = false) {
  return {
    personalDetails: {
      fullName: "Alexandria Montgomery-Fitzgerald",
      email: "alexandria.montgomery@example.com",
      phone: "+1 415 555 0186",
      location: "San Francisco, California",
      headline: "Principal Distributed Systems & Product Engineering Lead",
      website: "https://alexandria.example.com",
      linkedin: "linkedin.com/in/alexandria",
      github: "github.com/alexandria",
    },
    professionalSummary:
      "Principal engineer with 10+ years leading resilient cloud infrastructure and developer platforms.",
    experience: Array.from({ length: 10 }, (_, idx) => ({
      id: `exp-${idx}`,
      company: `Enterprise Systems Group ${idx + 1}`,
      position: `Lead Software Architect ${idx + 1}`,
      location: "Remote / Hybrid",
      startDate: "2018",
      endDate: idx === 0 ? "" : "2024",
      current: idx === 0,
      description:
        "Architected multi-region APIs handling 50k RPS.\nMentored 8 senior engineers across product squads.\nReduced P99 latency by 42%.",
    })),
    education: [
      {
        id: "edu-1",
        institution: "University of California, Berkeley",
        degree: "M.S.",
        field: "Electrical Engineering & Computer Science",
        startDate: "2014",
        endDate: "2016",
        description: "Focus on fault-tolerant distributed databases.",
      },
    ],
    skills: [
      { name: "TypeScript", proficiency: "Expert", years: 9 },
      { name: "PostgreSQL", proficiency: "Advanced", years: 7 },
      { name: "Next.js", proficiency: "Expert", years: 5 },
    ],
    projects: [
      {
        id: "proj-1",
        name: "Aptivio Telemetry Engine",
        role: "Creator",
        link: "https://example.com/telemetry",
        startDate: "2023",
        endDate: "2024",
        description: "Open-source tracing pipeline.",
      },
    ],
    certifications: [
      {
        id: "cert-1",
        name: "AWS Certified Solutions Architect",
        issuer: "Amazon Web Services",
        issueDate: "2023",
        credentialId: "AWS-12345",
        link: "https://example.com/cert",
      },
    ],
    achievements: [
      {
        id: "ach-1",
        title: "Distinguished Engineer Award",
        date: "2024",
        description: "Awarded for zero-downtime migration.",
      },
    ],
    languages: [{ id: "lang-1", name: "English", proficiency: "Native" }],
    sections: [],
    customSections: [
      {
        id: "cust-1",
        title: "Publications & Talks",
        content: "Keynote speaker on reliable web architecture (2024).",
      },
    ],
    includePhoto,
  };
}

test("WCAG contrast engine handles HEX, RGB, RGBA and preserves passing accents", () => {
  assert.ok(contrastMod.contrastRatio("#000000", "#ffffff") >= 20.9);
  assert.ok(contrastMod.contrastRatio("rgb(0, 0, 0)", "#fff") >= 20.9);
  assert.ok(contrastMod.contrastRatio("rgba(0, 0, 0, 0.5)", "#ffffff") > 3.5);
  // Passing accent is preserved unchanged
  assert.equal(contrastMod.ensureContrast("#172554", "#ffffff", 4.5), "#172554");
  // Failing coral accent on white is darkened within same hue family until >= 4.5:1
  const adjusted = contrastMod.ensureContrast("#e35c3c", "#ffffff", 4.5);
  assert.notEqual(adjusted, "#e35c3c");
  assert.ok(contrastMod.contrastRatio(adjusted, "#ffffff") >= 4.5);
});

test("all 25 Northstar themes achieve WCAG AA (>= 4.5:1) semantic text contrast", () => {
  assert.equal(registryMod.RESUME_TEMPLATE_IDS.length, 25);
  for (const id of registryMod.RESUME_TEMPLATE_IDS) {
    const theme = themesMod.getNorthstarTheme(id);
    const t = contrastMod.resolveThemeTokens(theme);

    for (const [name, fg, bg] of [
      ["primaryText", t.primaryText, t.pageBg],
      ["secondaryText", t.secondaryText, t.pageBg],
      ["mutedText", t.mutedText, t.pageBg],
      ["headingText", t.headingText, t.pageBg],
      ["accentText", t.accentText, t.pageBg],
      ["linkText", t.linkText, t.pageBg],
      ["accentFillText", t.accentFillText, t.accentFill],
      ["headerPrimaryText", t.headerPrimaryText, t.headerBg],
      ["headerSecondaryText", t.headerSecondaryText, t.headerBg],
      ["headerMutedText", t.headerMutedText, t.headerBg],
      ["headerHeadingText", t.headerHeadingText, t.headerBg],
      ["railPrimaryText", t.railPrimaryText, t.railBg],
      ["railSecondaryText", t.railSecondaryText, t.railBg],
      ["railMutedText", t.railMutedText, t.railBg],
      ["railHeadingText", t.railHeadingText, t.railBg],
    ]) {
      const ratio = contrastMod.contrastRatio(fg, bg);
      assert.ok(
        ratio >= 4.5,
        `${id}.${name} (${fg} on ${bg}) failed WCAG AA: ${ratio.toFixed(2)}:1`
      );
    }
  }
});

test("all 25 Northstar templates generate valid multi-page PDF buffers with long names and photo ON", async () => {
  const resumeData = makeLongResume(true);
  for (const id of registryMod.RESUME_TEMPLATE_IDS) {
    const buf = await pdfMod.renderResumePdf(
      {
        id: "00000000-0000-0000-0000-000000000001",
        firebase_uid: "u1",
        title: `PDF QA ${id}`,
        template_id: id,
        target_role: "Lead Engineer",
        resume_data: resumeData,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { avatarDataUri: VALID_PNG_DATA_URI }
    );
    assert.ok(Buffer.isBuffer(buf) && buf.length > 2000, `PDF too small for ${id}`);
    assert.equal(buf.subarray(0, 5).toString("ascii"), "%PDF-");
  }
});
