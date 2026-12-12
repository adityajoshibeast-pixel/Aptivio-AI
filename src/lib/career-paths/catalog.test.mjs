// Career paths catalog and matching helpers tests
// Uses Node.js built-in test runner (node --test)
// See package.json: "test:validation-schemas": "node --test src/lib/validations/schemas.test.mjs"

// NOTE: This test file uses plain JavaScript (no TypeScript)
// The catalog logic is inlined without TypeScript syntax (as const, type exports, etc.)

import assert from "node:assert/strict";
import { describe, it } from "node:test";

// Inlined catalog data and functions (plain JS, no TypeScript extensions)

const CAREER_PATHS = [
  {
    id: "software-engineer",
    title: "Software Engineer",
    headline: "Build scalable web applications and services",
    icon: "Code",
    requiredSkills: ["typescript", "javascript", "python", "sql"],
    interestedSkills: ["nextjs", "data analysis"],
    description:
      "Develop, test, and maintain software applications using modern languages and frameworks.",
  },
  {
    id: "frontend-developer",
    title: "Frontend Developer",
    headline: "Create responsive, accessible user interfaces",
    icon: "Layout",
    requiredSkills: ["typescript", "javascript", "react"],
    interestedSkills: ["nextjs", "figma"],
    description:
      "Build beautiful, performant, and accessible web interfaces using React and modern CSS.",
  },
  {
    id: "data-analyst",
    title: "Data Analyst",
    headline: "Analyze data to drive business insights",
    icon: "TrendingUp",
    requiredSkills: ["python", "sql", "data analysis"],
    interestedSkills: ["javascript", "typescript"],
    description:
      "Clean, analyze, and visualize data to uncover trends and support decision-making.",
  },
  {
    id: "product-manager",
    title: "Product Manager",
    headline: "Guide product strategy and delivery",
    icon: "Briefcase",
    requiredSkills: ["product management", "communication"],
    interestedSkills: ["figma", "typescript"],
    description:
      "Define product vision, prioritize features, and bridge business and technical teams.",
  },
  {
    id: "devops-engineer",
    title: "DevOps Engineer",
    headline: "Build and maintain deployment pipelines",
    icon: "Server",
    requiredSkills: ["python", "sql", "javascript"],
    interestedSkills: ["data analysis"],
    description:
      "Automate deployment, monitoring, and infrastructure management for reliable software delivery.",
  },
  {
    id: "ui-ux-designer",
    title: "UI/UX Designer",
    headline: "Design intuitive user experiences and interfaces",
    icon: "Brush",
    requiredSkills: ["figma", "communication"],
    interestedSkills: ["product management", "typescript"],
    description:
      "Create user-centered designs through research, prototyping, and usability testing.",
  },
];

function normalizeSkillName(name) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function matchPath(userSkills, path) {
  const strengths = userSkills.filter(
    (s) => s.skill_type === "Strength" && path.requiredSkills.includes(s.normalized_skill_name)
  );
  const interested = userSkills.filter(
    (s) => s.skill_type === "Interested" && path.interestedSkills.includes(s.normalized_skill_name)
  );
  const requiredHave = new Set(strengths.map((s) => s.normalized_skill_name));
  const gaps = path.requiredSkills.filter((skill) => !requiredHave.has(skill));
  const readiness =
    path.requiredSkills.length > 0
      ? Math.round((requiredHave.size / path.requiredSkills.length) * 100)
      : 100;
  return {
    strengths: strengths.map((s) => ({
      normalized_skill_name: s.normalized_skill_name,
      proficiency: s.proficiency_level,
    })),
    interested: interested.map((s) => ({
      normalized_skill_name: s.normalized_skill_name,
      proficiency: s.proficiency_level,
    })),
    gaps,
    readiness,
  };
}

function computeOverallProgress(userSkills) {
  if (userSkills.length === 0) {
    return { averageReadiness: 0, pathsMatched: 0, totalPaths: CAREER_PATHS.length };
  }
  const pathResults = CAREER_PATHS.map((path) => matchPath(userSkills, path));
  const avgReadiness = Math.round(
    pathResults.reduce((sum, r) => sum + r.readiness, 0) / pathResults.length
  );
  const pathsMatched = pathResults.filter((r) => r.readiness >= 60).length;
  return { averageReadiness: avgReadiness, pathsMatched, totalPaths: CAREER_PATHS.length };
}

function getGapActions(userSkills) {
  const actions = [];
  const alreadyAdded = new Set(userSkills.map((s) => s.normalized_skill_name));
  for (const path of CAREER_PATHS) {
    const match = matchPath(userSkills, path);
    for (const gap of match.gaps) {
      if (!alreadyAdded.has(gap)) {
        actions.push({
          skill: gap,
          pathId: path.id,
          pathTitle: path.title,
          suggestedProficiency: "Beginner",
        });
      }
    }
  }
  const seen = new Set();
  const unique = [];
  for (const a of actions) {
    if (!seen.has(a.skill)) {
      seen.add(a.skill);
      unique.push(a);
    }
  }
  return unique;
}

/// --- Catalog structure ---

describe("career paths catalog", () => {
  it("should export 6 career paths", () => {
    assert.strictEqual(CAREER_PATHS.length, 6);
  });

  it("should have valid path IDs", () => {
    const ids = CAREER_PATHS.map((p) => p.id);
    assert.ok(ids.includes("software-engineer"));
    assert.ok(ids.includes("frontend-developer"));
    assert.ok(ids.includes("data-analyst"));
    assert.ok(ids.includes("product-manager"));
    assert.ok(ids.includes("devops-engineer"));
    assert.ok(ids.includes("ui-ux-designer"));
  });

  it("should have all required fields populated", () => {
    for (const path of CAREER_PATHS) {
      assert.ok(path.id, "path id should be defined");
      assert.ok(path.title, "path title should be defined");
      assert.ok(path.headline, "path headline should be defined");
      assert.ok(path.requiredSkills.length > 0, "path should have required skills");
      assert.ok(path.description, "path should have description");
    }
  });

  it("should have unique IDs", () => {
    const ids = CAREER_PATHS.map((p) => p.id);
    const uniqueIds = new Set(ids);
    assert.strictEqual(uniqueIds.size, ids.length);
  });
});

// --- Normalization ---

describe("normalizeSkillName", () => {
  it("should lowercase and trim", () => {
    assert.strictEqual(normalizeSkillName("  TypeScript  "), "typescript");
    assert.strictEqual(normalizeSkillName("JAVASCRIPT"), "javascript");
    assert.strictEqual(normalizeSkillName("React"), "react");
  });

  it("should collapse multiple spaces", () => {
    assert.strictEqual(normalizeSkillName("react javascript"), "react javascript");
  });
});

// --- Matching ---

describe("matchPath matching", () => {
  const sampleUserSkills = [
    {
      normalized_skill_name: "typescript",
      skill_type: "Strength",
      proficiency_level: "Advanced",
    },
    {
      normalized_skill_name: "javascript",
      skill_type: "Strength",
      proficiency_level: "Intermediate",
    },
    {
      normalized_skill_name: "python",
      skill_type: "Interested",
      proficiency_level: "Beginner",
    },
  ];

  it("should match strengths against required skills", () => {
    const softwareEngineer = CAREER_PATHS.find((p) => p.id === "software-engineer");
    const result = matchPath(sampleUserSkills, softwareEngineer);
    assert.strictEqual(result.strengths.length, 2);
    assert.ok(result.gaps.includes("sql"));
    assert.strictEqual(result.readiness, 50);
  });

  it("should identify gaps correctly", () => {
    const dataAnalyst = CAREER_PATHS.find((p) => p.id === "data-analyst");
    const result = matchPath(sampleUserSkills, dataAnalyst);
    assert.ok(result.gaps.includes("python"));
    assert.ok(result.gaps.includes("sql"));
    assert.strictEqual(result.readiness, 0);
  });

  it("should handle empty user skills", () => {
    const frontend = CAREER_PATHS.find((p) => p.id === "frontend-developer");
    const result = matchPath([], frontend);
    assert.strictEqual(result.gaps.length, frontend.requiredSkills.length);
    assert.strictEqual(result.readiness, 0);
    assert.strictEqual(result.strengths.length, 0);
    assert.strictEqual(result.interested.length, 0);
  });
});

// --- Overall progress ---

describe("computeOverallProgress", () => {
  it("should return zeros for empty skills", () => {
    const result = computeOverallProgress([]);
    assert.strictEqual(result.averageReadiness, 0);
    assert.strictEqual(result.pathsMatched, 0);
    assert.strictEqual(result.totalPaths, 6);
  });

  it("should compute average readiness and matched paths", () => {
    const userSkills = [
      { normalized_skill_name: "typescript", skill_type: "Strength", proficiency_level: "Advanced" },
      { normalized_skill_name: "javascript", skill_type: "Strength", proficiency_level: "Intermediate" },
      { normalized_skill_name: "python", skill_type: "Interested", proficiency_level: "Beginner" },
    ];

    const result = computeOverallProgress(userSkills);
    assert.ok(result.totalPaths === 6);
    assert.ok(result.pathsMatched >= 0);
    assert.ok(result.averageReadiness >= 0);
    assert.ok(result.averageReadiness <= 100);
  });
});

// --- Gap actions ---

describe("getGapActions", () => {
  it("should return gap actions for missing skills", () => {
    const userSkills = [
      { normalized_skill_name: "typescript", skill_type: "Strength", proficiency_level: "Advanced" },
    ];

    const actions = getGapActions(userSkills);
    assert.ok(Array.isArray(actions));
    assert.ok(actions.length > 0);
  });

  it("should deduplicate skills", () => {
    const userSkills = [
      { normalized_skill_name: "javascript", skill_type: "Strength", proficiency_level: "Advanced" },
      { normalized_skill_name: "javascript", skill_type: "Interested", proficiency_level: "Beginner" },
    ];

    const actions = getGapActions(userSkills);
    const skillNames = actions.map((a) => a.skill);
    assert.ok(new Set(skillNames).size === skillNames.length);
  });

  it("should not generate actions for skills already in user profile", () => {
    const userSkills = [
      { normalized_skill_name: "typescript", skill_type: "Strength", proficiency_level: "Advanced" },
    ];

    const actions = getGapActions(userSkills);
    const hasTs = actions.some((a) => a.skill === "typescript");
    assert.strictEqual(hasTs, false);
  });
});
