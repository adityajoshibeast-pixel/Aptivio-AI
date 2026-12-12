import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";

const aiPath = fileURLToPath(new URL("./ai.ts", import.meta.url));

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

function createResumeData() {
  return {
    personalDetails: {
      fullName: "",
      email: "",
      phone: "",
      location: "",
      headline: "",
      website: "",
      linkedin: "",
      github: "",
    },
    professionalSummary: "",
    education: [],
    experience: [],
    projects: [],
    certifications: [],
    achievements: [],
    languages: [],
    skills: [],
    sections: [],
    customSections: [],
  };
}

function createHarness(profile) {
  const requests = [];
  const provider = {
    async chat(messages) {
      requests.push(messages);
      const isGeneration = messages.some((message) => message.content.includes("Generate resume enhancements"));
      return {
        content: isGeneration
          ? JSON.stringify({
            professionalSummary: "Platform engineer with measurable cloud reliability experience.",
            skills: [{ name: "TypeScript", proficiency: "Advanced" }],
            missingInformation: [],
          })
          : JSON.stringify({
            overallAssessment: "Clear career progression and impact.",
            sectionFindings: [{ section: "Experience", status: "strong", finding: "Impact is clear." }],
            strengths: ["Specific outcomes are included."],
            missingInformation: [],
            suggestions: ["Add a measurable result."],
          }),
      };
    },
  };
  const supabase = {
    from(table) {
      assert.equal(table, "user_profiles");
      const query = {
        select() { return query; },
        eq(field, value) {
          assert.equal(field, "firebase_uid");
          assert.equal(value, "test-uid");
          return query;
        },
        async maybeSingle() { return { data: profile, error: null }; },
      };
      return query;
    },
  };
  const module = loadTypeScriptModule(aiPath, {
    "@/lib/ai/client": { getAiProvider: () => provider },
    "@/lib/assistant/get-user-context": {
      async getAuthenticatedUserContext() {
        return {
          skills: [{
            display_name: "TypeScript",
            proficiency_level: "Advanced",
            years_of_experience: 8,
          }],
        };
      },
    },
    "@/lib/supabase/admin": { getSupabaseAdmin: () => supabase },
    "@/lib/validations/resume": { resumeDataSchema: { parse(value) { return value; } } },
    "./defaults": { createDefaultResumeData: createResumeData },
  });
  return { module, requests };
}

const privateProfile = {
  full_name: "M1_PRIVATE_FULL_NAME",
  email: "m1-private@example.test",
  phone: "+1 (415) 555-2671",
  city: "M1_PRIVATE_CITY",
  country: "M1_PRIVATE_COUNTRY",
  headline: "Staff platform engineer",
  personal_website: "https://m1-private.example.test",
  linkedin_url: "https://www.linkedin.com/in/m1-private-person",
  github_url: "https://github.com/m1-private-person",
  education: [{
    id: "education-1",
    institution: "Career University",
    degree: "BSc",
    field: "Computer Science",
    startDate: "2014",
    endDate: "2018",
    description: "Focused on distributed systems.",
  }],
  work_experience: [{
    id: "experience-1",
    company: "Example Systems",
    position: "Platform Engineer",
    location: "Seattle",
    startDate: "2019",
    endDate: "2024",
    current: false,
    description: "Improved service reliability by 30%.",
  }],
  projects: [],
  certifications: [],
  achievements: [],
  languages: [],
};

test("resume generation excludes personal identifiers from AI requests and preserves local profile details", async () => {
  const { module, requests } = createHarness(privateProfile);
  const result = await module.generateResumeWithAi(
    "test-uid",
    "Senior platform engineer",
    "modern-professional",
    "Emphasize cloud systems; contact me at instructions@example.test or +1 415-555-2671."
  );
  const requestText = JSON.stringify(requests);

  for (const privateValue of [
    privateProfile.full_name,
    privateProfile.email,
    privateProfile.phone,
    privateProfile.city,
    privateProfile.country,
    privateProfile.personal_website,
    privateProfile.linkedin_url,
    privateProfile.github_url,
    "instructions@example.test",
    "+1 415-555-2671",
  ]) {
    assert.equal(requestText.includes(privateValue), false, `AI request included ${privateValue}`);
  }
  for (const careerValue of [
    "Staff platform engineer",
    "Career University",
    "Example Systems",
    "Improved service reliability by 30%.",
    "TypeScript",
    "Senior platform engineer",
  ]) {
    assert.equal(requestText.includes(careerValue), true, `AI request omitted career information ${careerValue}`);
  }

  assert.deepEqual(result.resumeData.personalDetails, {
    fullName: privateProfile.full_name,
    email: privateProfile.email,
    phone: privateProfile.phone,
    location: "M1_PRIVATE_CITY, M1_PRIVATE_COUNTRY",
    headline: privateProfile.headline,
    website: privateProfile.personal_website,
    linkedin: privateProfile.linkedin_url,
    github: privateProfile.github_url,
  });
});

test("resume analysis excludes personal identifiers, sanitizes free text, and does not mutate saved resume data", async () => {
  const { module, requests } = createHarness(null);
  const resumeData = createResumeData();
  resumeData.personalDetails = {
    fullName: "ANALYSIS_PRIVATE_NAME",
    email: "analysis-private@example.test",
    phone: "+44 20 7946 0958",
    location: "ANALYSIS_PRIVATE_LOCATION",
    headline: "Senior data engineer",
    website: "https://analysis-private.example.test",
    linkedin: "https://www.linkedin.com/in/analysis-private-person",
    github: "https://github.com/analysis-private-person",
  };
  resumeData.experience = [{
    id: "experience-2",
    company: "Data Works",
    position: "Data Engineer",
    location: "London",
    startDate: "2020",
    endDate: "2024",
    current: false,
    description: "Built reliable pipelines. Email analysis-inline@example.test or call +44 20 7946 0958. Portfolio https://inline-private.example.test.",
  }];
  const originalResumeData = JSON.parse(JSON.stringify(resumeData));

  await module.analyzeResumeWithAi(
    resumeData,
    "Build data products. Recruiter: recruiter-private@example.test, +1 212-555-0198.",
    "Senior data engineer"
  );

  const requestText = JSON.stringify(requests);
  for (const privateValue of [
    "ANALYSIS_PRIVATE_NAME",
    "analysis-private@example.test",
    "+44 20 7946 0958",
    "ANALYSIS_PRIVATE_LOCATION",
    "https://analysis-private.example.test",
    "analysis-inline@example.test",
    "https://inline-private.example.test",
    "recruiter-private@example.test",
    "+1 212-555-0198",
  ]) {
    assert.equal(requestText.includes(privateValue), false, `AI request included ${privateValue}`);
  }
  for (const careerValue of ["Senior data engineer", "Data Works", "Built reliable pipelines", "London"]) {
    assert.equal(requestText.includes(careerValue), true, `AI request omitted career information ${careerValue}`);
  }
  assert.deepEqual(resumeData, originalResumeData);
});
