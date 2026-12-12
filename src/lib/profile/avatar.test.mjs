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

const avatarMod = loadTs("./avatar.ts");
const adapterMod = loadTs("../resume/northstar-adapter.ts");
const registryMod = loadTs("../../features/resume-studio/templates/registry.ts");
const themesMod = loadTs("../../features/resume-studio/templates/northstar/themes.ts");
const contrastMod = loadTs("../../features/resume-studio/templates/northstar/contrast.ts");
const nsRendererMod = loadTs(
  "../../features/resume-studio/templates/northstar/renderer.tsx",
  {
    "@/lib/resume/northstar-adapter": adapterMod,
    "./themes": themesMod,
    "./contrast": contrastMod,
  }
);
const topRendererMod = loadTs("../../features/resume-studio/templates/renderer.tsx", {
  "./registry": registryMod,
  "./northstar/renderer": nsRendererMod,
});

// Minimal valid 1x1 PNG (68 bytes)
const VALID_PNG_BYTES = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);
const VALID_JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
const VALID_WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);

function makeResumeData(includePhoto = false) {
  return {
    personalDetails: {
      fullName: "Avery Morgan",
      email: "avery@example.com",
      phone: "+1 415 555 0186",
      location: "San Francisco, CA",
      headline: "Senior Engineer",
      website: "https://example.com",
      linkedin: "",
      github: "github.com/avery",
    },
    professionalSummary: "Building reliable platforms.",
    experience: [
      {
        id: "exp-1",
        company: "Northstar Labs",
        position: "Staff Engineer",
        location: "Remote",
        startDate: "2022",
        endDate: "",
        current: true,
        description: "Led core platform delivery.",
      },
    ],
    education: [],
    skills: [{ name: "TypeScript", proficiency: "Expert", years: 6 }],
    projects: [],
    certifications: [],
    achievements: [],
    languages: [],
    sections: [],
    customSections: [],
    includePhoto,
  };
}

test("magic-byte validation accepts JPEG, PNG, and WebP and rejects SVG, HTML, spoofed, empty, and >5MB", () => {
  assert.equal(avatarMod.validateAvatarBytes(VALID_JPEG_BYTES).ok, true);
  assert.equal(avatarMod.validateAvatarBytes(new Uint8Array(VALID_PNG_BYTES)).ok, true);
  assert.equal(avatarMod.validateAvatarBytes(VALID_WEBP_BYTES).ok, true);

  // SVG & HTML disguised as files
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  const html = Buffer.from("<!doctype html><html><body>hi</body></html>");
  assert.equal(avatarMod.validateAvatarBytes(new Uint8Array(svg)).status, 415);
  assert.equal(avatarMod.validateAvatarBytes(new Uint8Array(html)).status, 415);
  assert.equal(avatarMod.validateAvatarBytes(new Uint8Array(0)).status, 400);

  // Over 5 MB
  const huge = new Uint8Array(avatarMod.AVATAR_MAX_BYTES + 1);
  huge[0] = 0xff; huge[1] = 0xd8; huge[2] = 0xff;
  assert.equal(avatarMod.validateAvatarBytes(huge).status, 413);
});

test("object paths are non-guessable, owner-scoped, and reject cross-user or traversal paths", () => {
  const pathA = avatarMod.buildAvatarObjectPath("uid-alpha", "png");
  assert.ok(!pathA.includes("uid-alpha"));
  assert.equal(avatarMod.isOwnedAvatarPath("uid-alpha", pathA), true);
  assert.equal(avatarMod.isOwnedAvatarPath("uid-beta", pathA), false);
  assert.equal(avatarMod.isOwnedAvatarPath("uid-alpha", `../${pathA}`), false);
  assert.equal(avatarMod.isOwnedAvatarPath("uid-alpha", "/etc/passwd"), false);
  assert.equal(avatarMod.isOwnedAvatarPath("uid-alpha", null), false);
});

test("avatar API enforces auth and supports upload, replace (removes old object), and delete", async () => {
  const storageObjects = new Map();
  const profileRow = { firebase_uid: "u1", avatar_path: null };
  const removedPaths = [];

  const mockSupabase = {
    from() {
      let updateData = null;
      const chain = {
        select() { return chain; },
        eq() { return chain; },
        update(d) { updateData = d; return chain; },
        async maybeSingle() { return { data: { ...profileRow }, error: null }; },
        then(resolve) {
          if (updateData) Object.assign(profileRow, updateData);
          return Promise.resolve({ error: null }).then(resolve);
        },
      };
      return chain;
    },
    storage: {
      from() {
        return {
          async upload(p, bytes) { storageObjects.set(p, bytes); return { error: null }; },
          async remove(paths) {
            for (const p of paths) { removedPaths.push(p); storageObjects.delete(p); }
            return { error: null };
          },
          async createSignedUrl(p) {
            return storageObjects.has(p)
              ? { data: { signedUrl: `https://signed.example.com/${p}` }, error: null }
              : { data: null, error: { message: "Object not found" } };
          },
        };
      },
    },
  };

  class MockNextResponse {
    constructor(body, init = {}) { this.body = body; this.status = init.status || 200; }
    static json(data, init = {}) { return new MockNextResponse(data, init); }
  }
  class AuthVerificationError extends Error {
    constructor(msg, status = 401) { super(msg); this.status = status; }
  }

  const routeAuthed = loadTs("../../app/api/profile/avatar/route.ts", {
    "next/server": { NextResponse: MockNextResponse },
    "@/lib/supabase/admin": { getSupabaseAdmin: () => mockSupabase },
    "@/lib/server/verify-firebase-token": {
      AuthVerificationError,
      verifyFirebaseToken: async () => ({ uid: "u1", email: "u1@example.com", name: "User One" }),
    },
    "@/lib/profile/avatar": avatarMod,
  });

  // 1. Initially empty
  const g0 = await routeAuthed.GET({});
  assert.equal(g0.body.hasAvatar, false);

  // 2. Upload valid PNG
  const f1 = new File([VALID_PNG_BYTES], "avatar.png", { type: "image/png" });
  const up1 = await routeAuthed.POST({ formData: async () => ({ get: () => f1 }) });
  assert.equal(up1.status, 200);
  assert.equal(up1.body.hasAvatar, true);
  assert.ok(up1.body.avatarUrl.startsWith("https://signed.example.com/"));
  const firstPath = profileRow.avatar_path;
  assert.ok(firstPath);

  // 3. Reject spoofed SVG pretending to be image/jpeg
  const badFile = new File(["<svg></svg>"], "fake.jpg", { type: "image/jpeg" });
  const badUp = await routeAuthed.POST({ formData: async () => ({ get: () => badFile }) });
  assert.equal(badUp.status, 415);

  // 4. Replace avatar — removes first object
  const f2 = new File([VALID_PNG_BYTES], "new.png", { type: "image/png" });
  const up2 = await routeAuthed.POST({ formData: async () => ({ get: () => f2 }) });
  assert.equal(up2.status, 200);
  assert.notEqual(profileRow.avatar_path, firstPath);
  assert.ok(removedPaths.includes(firstPath));

  // 5. Delete removes object and clears DB path
  const currentPath = profileRow.avatar_path;
  const del = await routeAuthed.DELETE({});
  assert.equal(del.status, 200);
  assert.equal(del.body.hasAvatar, false);
  assert.equal(profileRow.avatar_path, null);
  assert.ok(removedPaths.includes(currentPath));

  // 6. Unauthorized rejected
  const routeUnauth = loadTs("../../app/api/profile/avatar/route.ts", {
    "next/server": { NextResponse: MockNextResponse },
    "@/lib/supabase/admin": { getSupabaseAdmin: () => mockSupabase },
    "@/lib/server/verify-firebase-token": {
      AuthVerificationError,
      verifyFirebaseToken: async () => { throw new AuthVerificationError("Unauthorized", 401); },
    },
    "@/lib/profile/avatar": avatarMod,
  });
  const unauthRes = await routeUnauth.GET({});
  assert.equal(unauthRes.status, 401);
});

test("all 25 Northstar templates omit avatar container when OFF and place intentionally when ON", () => {
  const signedUrl = "https://signed.example.com/avatar.png";
  for (const id of registryMod.RESUME_TEMPLATE_IDS) {
    const theme = themesMod.getNorthstarTheme(id);
    const expectedCfg = themesMod.getNorthstarPhotoConfig(theme);

    // OFF: zero image, zero ns-avatar class, no reserved placement
    const htmlOff = renderToStaticMarkup(
      React.createElement(topRendererMod.ResumeTemplateRenderer, {
        data: makeResumeData(false),
        templateId: id,
        avatarUrl: signedUrl,
      })
    );
    assert.equal(htmlOff.includes("<img"), false, `Unexpected <img> when OFF for ${id}`);
    assert.equal(htmlOff.includes("ns-avatar"), false, `Unexpected ns-avatar container when OFF for ${id}`);
    assert.ok(htmlOff.includes('data-photo-placement="none"'), `Expected none placement when OFF for ${id}`);

    // ON: renders intentional placement
    const htmlOn = renderToStaticMarkup(
      React.createElement(topRendererMod.ResumeTemplateRenderer, {
        data: makeResumeData(true),
        templateId: id,
        avatarUrl: signedUrl,
      })
    );
    assert.ok(htmlOn.includes("<img"), `Missing <img> when ON for ${id}`);
    assert.ok(htmlOn.includes(`data-photo-placement="${expectedCfg.placement}"`), `Wrong placement for ${id}`);
    if (id === "portfolio-first") {
      assert.equal(htmlOn.includes("ns-monogram"), false, "template-18 should replace monogram with photo when ON");
    }
  }
});

test("PDF export generates valid buffers with photo ON and OFF across placement types", async () => {
  const pdfMod = loadTs("../resume/pdf.tsx", {
    "@/lib/resume/northstar-adapter": adapterMod,
    "@/features/resume-studio/templates/registry": registryMod,
    "@/features/resume-studio/templates/northstar/themes": themesMod,
    "@/features/resume-studio/templates/northstar/contrast": contrastMod,
  });

  const dataUri = `data:image/png;base64,${VALID_PNG_BYTES.toString("base64")}`;
  for (const tplId of ["blue-matrix", "portfolio-first", "executive-edge", "leadership-profile"]) {
    const bufOn = await pdfMod.renderResumePdf(
      {
        id: "00000000-0000-0000-0000-000000000001",
        firebase_uid: "u1",
        title: `Photo ${tplId}`,
        template_id: tplId,
        target_role: "Engineer",
        resume_data: makeResumeData(true),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { avatarDataUri: dataUri }
    );
    assert.equal(bufOn.subarray(0, 5).toString("ascii"), "%PDF-");

    const bufOff = await pdfMod.renderResumePdf(
      {
        id: "00000000-0000-0000-0000-000000000001",
        firebase_uid: "u1",
        title: `NoPhoto ${tplId}`,
        template_id: tplId,
        target_role: "Engineer",
        resume_data: makeResumeData(false),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { avatarDataUri: dataUri }
    );
    assert.equal(bufOff.subarray(0, 5).toString("ascii"), "%PDF-");
  }
});
