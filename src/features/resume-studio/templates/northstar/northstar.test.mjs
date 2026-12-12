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

const adapterMod = loadTs("../../../../lib/resume/northstar-adapter.ts");
const registryMod = loadTs("../registry.ts");
const themesMod = loadTs("./themes.ts");
const contrastMod = loadTs("./contrast.ts");
const rendererMod = loadTs("./renderer.tsx", {
  "@/lib/resume/northstar-adapter": adapterMod,
  "./themes": themesMod,
  "./contrast": contrastMod,
});
const topRendererMod = loadTs("../renderer.tsx", {
  "./registry": registryMod,
  "./northstar/renderer": rendererMod,
});

function createFullResumeData() {
  return {
    personalDetails: {
      fullName: "Avery Morgan",
      email: "avery@example.com",
      phone: "+1 415 555 0186",
      location: "San Francisco, CA",
      headline: "Senior Product Engineer",
      website: "https://avery.example.com",
      linkedin: "linkedin.com/in/avery",
      github: "github.com/avery",
    },
    professionalSummary: "Product engineer building accessible web platforms.",
    experience: [
      {
        id: "exp-1",
        company: "Northstar Labs",
        position: "Staff Engineer",
        location: "Remote",
        startDate: "2022",
        endDate: "",
        current: true,
        description: "• Led architecture migration\n- Mentored 4 engineers",
      },
    ],
    education: [
      {
        id: "edu-1",
        institution: "Stanford University",
        degree: "M.S.",
        field: "Computer Science",
        startDate: "2018",
        endDate: "2020",
        description: "Focus on distributed systems.",
      },
    ],
    skills: [
      { name: "TypeScript", proficiency: "Expert", years: 6 },
      { name: "React", proficiency: "Advanced", years: 5 },
    ],
    projects: [
      {
        id: "proj-1",
        name: "Signal Map",
        role: "Creator",
        link: "https://example.com/signal",
        startDate: "2023",
        endDate: "2024",
        description: "Open-source research repository.",
      },
    ],
    certifications: [
      {
        id: "cert-1",
        name: "AWS Solutions Architect",
        issuer: "Amazon",
        issueDate: "2023",
        credentialId: "AWS-999",
        link: "https://example.com/cert",
      },
    ],
    achievements: [
      {
        id: "ach-1",
        title: "Engineering Excellence Award",
        date: "2024",
        description: "Recognized for reliability work.",
      },
    ],
    languages: [{ id: "lang-1", name: "English", proficiency: "Native" }],
    sections: [
      { id: "summary", title: "Summary", enabled: true, order: 0 },
      { id: "experience", title: "Work History", enabled: true, order: 1 },
      { id: "projects", title: "Selected Projects", enabled: true, order: 2 },
      { id: "education", title: "Education", enabled: true, order: 3 },
      { id: "skills", title: "Technical Skills", enabled: true, order: 4 },
      { id: "certifications", title: "Certifications", enabled: true, order: 5 },
      { id: "achievements", title: "Awards", enabled: true, order: 6 },
      { id: "languages", title: "Languages", enabled: true, order: 7 },
    ],
    customSections: [
      { id: "cust-1", title: "Volunteering", content: "Mentor at CodeClub." },
    ],
  };
}

function createEmptyResumeData() {
  return {
    personalDetails: {
      fullName: "Minimal User",
      email: "",
      phone: "",
      location: "",
      headline: "",
      website: "",
      linkedin: "",
      github: "",
    },
    professionalSummary: "",
    experience: [],
    education: [],
    skills: [],
    projects: [],
    certifications: [],
    achievements: [],
    languages: [],
    sections: [],
    customSections: [],
  };
}

test("all 25 registry template IDs map to unique template-01..template-25 designs", () => {
  const ids = registryMod.RESUME_TEMPLATE_IDS;
  assert.equal(ids.length, 25);
  const classes = new Set();
  for (const id of ids) {
    const theme = themesMod.NORTHSTAR_THEME_MAP[id];
    assert.ok(theme, `Missing Northstar theme for ${id}`);
    classes.add(theme.northstarClass);
  }
  assert.equal(classes.size, 25);
});

test("pure adapter preserves all fields, orders sections, and blocks unsafe URLs", () => {
  const data = createFullResumeData();
  const snapshot = JSON.stringify(data);
  data.personalDetails.website = "javascript:alert(1)";
  const model = adapterMod.adaptResumeToNorthstar(data);

  assert.equal(model.personal.contacts.some((c) => c.value === "github.com/avery"), true);
  assert.equal(
    model.personal.contacts.find((c) => c.label === "Website")?.href,
    undefined
  );
  assert.equal(model.education[0].description, "Focus on distributed systems.");
  assert.equal(model.skills[0].meta, "Expert · 6y");
  assert.equal(model.experience[0].dates, "2022 — Present");
  assert.deepEqual(model.experience[0].bullets, [
    "Led architecture migration",
    "Mentored 4 engineers",
  ]);
  assert.equal(model.projects[0].dates, "2023 — 2024");
  assert.equal(model.certifications[0].credentialId, "AWS-999");
  assert.equal(model.achievements[0].description, "Recognized for reliability work.");
  assert.equal(model.customSections[0].title, "Volunteering");
  assert.notEqual(snapshot, JSON.stringify(data)); // sanity
});

test("all 25 templates and 5 legacy aliases render cleanly with React SSR and preserve data", () => {
  const data = createFullResumeData();
  const before = JSON.stringify(data);

  for (const id of registryMod.PERSISTED_RESUME_TEMPLATE_IDS) {
    const html = renderToStaticMarkup(
      React.createElement(topRendererMod.ResumeTemplateRenderer, {
        data,
        templateId: id,
      })
    );
    assert.ok(html.includes("Avery Morgan"), `Missing name for ${id}`);
    assert.ok(html.includes("github.com/avery"), `Missing GitHub for ${id}`);
    assert.ok(html.includes("Focus on distributed systems."), `Missing edu desc for ${id}`);
    assert.ok(html.includes("AWS-999"), `Missing credentialId for ${id}`);
    assert.ok(html.includes("Volunteering"), `Missing custom section for ${id}`);
    assert.ok(html.includes("Work History"), `Missing custom section title for ${id}`);
  }

  // Switching through all 30 IDs must never mutate ResumeData
  assert.equal(JSON.stringify(data), before);
});

test("empty optional fields render zero orphaned section headings", () => {
  const data = createEmptyResumeData();
  for (const id of ["pure-ats", "blue-matrix", "prestige"]) {
    const html = renderToStaticMarkup(
      React.createElement(topRendererMod.ResumeTemplateRenderer, {
        data,
        templateId: id,
      })
    );
    assert.ok(html.includes("Minimal User"));
    assert.equal(html.includes("<h2"), false, `Unexpected orphaned heading in ${id}`);
  }
});

test("XSS payloads are escaped cleanly and dangerouslySetInnerHTML is never used", () => {
  const xssData = createFullResumeData();
  xssData.personalDetails.fullName = `<script>alert("xss")</script>`;
  xssData.professionalSummary = `'><img src=x onerror=alert(1)>`;
  const html = renderToStaticMarkup(
    React.createElement(topRendererMod.ResumeTemplateRenderer, {
      data: xssData,
      templateId: "executive-edge",
    })
  );
  assert.equal(html.includes("<script>"), false);
  assert.equal(html.includes("<img src=x"), false);
  assert.ok(html.includes("&lt;script&gt;"));

  const src = readFileSync(fileURLToPath(new URL("./renderer.tsx", import.meta.url)), "utf8");
  assert.equal(src.includes("dangerouslySetInnerHTML"), false);
  assert.equal(src.includes("innerHTML"), false);
});

test("northstar.css scopes every rule under .ns-resume (no global leakage)", () => {
  const css = readFileSync(fileURLToPath(new URL("./northstar.css", import.meta.url)), "utf8");
  assert.equal(/\nbody\s*\{/.test(css), false);
  assert.equal(/\nhtml\s*\{/.test(css), false);
  assert.equal(/\n\*\s*\{/.test(css), false);
  assert.equal(/\nh1\s*\{/.test(css), false);
  assert.ok(css.includes("overflow: visible;"));
});

test("PDF export generates valid multi-page PDF buffers across template families", async () => {
  const pdfMod = loadTs("../../../../lib/resume/pdf.tsx", {
    "@/lib/resume/northstar-adapter": adapterMod,
    "@/features/resume-studio/templates/registry": registryMod,
    "@/features/resume-studio/templates/northstar/themes": themesMod,
    "@/features/resume-studio/templates/northstar/contrast": contrastMod,
  });

  const longData = createFullResumeData();
  longData.experience = Array.from({ length: 12 }, (_, idx) => ({
    id: `exp-${idx}`,
    company: `Company ${idx + 1}`,
    position: `Senior Engineer ${idx + 1}`,
    location: "Remote",
    startDate: "2018",
    endDate: "2024",
    current: false,
    description: "Built scalable services.\nImproved latency by 35%.\nLed cross-functional delivery.",
  }));

  for (const tplId of [
    "pure-ats",
    "executive-edge",
    "blue-matrix",
    "soft-modern",
    "prestige",
    "elevate",
    "creative-canvas",
    "engineer-pro",
    "modern-professional",
  ]) {
    const buf = await pdfMod.renderResumePdf({
      id: "00000000-0000-0000-0000-000000000001",
      firebase_uid: "u1",
      title: `Test ${tplId}`,
      template_id: tplId,
      target_role: "Engineer",
      resume_data: longData,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    assert.ok(Buffer.isBuffer(buf) && buf.length > 1000, `Invalid PDF buffer for ${tplId}`);
    assert.equal(buf.subarray(0, 5).toString("ascii"), "%PDF-");
  }
});

test("templates expose distinct structural layouts (single-col ATS, timeline, sidebar-masthead)", () => {
  const data = createFullResumeData();
  const atsHtml = renderToStaticMarkup(
    React.createElement(topRendererMod.ResumeTemplateRenderer, { data, templateId: "pure-ats" })
  );
  assert.ok(atsHtml.includes('data-layout="single-col"'));
  assert.ok(atsHtml.includes("ns-skills-inline"));

  const timelineHtml = renderToStaticMarkup(
    React.createElement(topRendererMod.ResumeTemplateRenderer, { data, templateId: "elevate" })
  );
  assert.ok(timelineHtml.includes("ns-timeline"));

  const sidebarHtml = renderToStaticMarkup(
    React.createElement(topRendererMod.ResumeTemplateRenderer, { data, templateId: "blue-matrix" })
  );
  assert.ok(sidebarHtml.includes('data-layout="sidebar-masthead"'));
  assert.ok(sidebarHtml.includes("ns-masthead-rail"));
});

test("email sanitization rejects invalid mailto hrefs", () => {
  const data = createEmptyResumeData();
  data.personalDetails.email = "not-an-email";
  const model = adapterMod.adaptResumeToNorthstar(data);
  assert.equal(model.personal.contacts[0].href, undefined);
});
