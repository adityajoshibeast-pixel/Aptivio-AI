// Debug the gap actions test
const CAREER_PATHS = [
  { id: "software-engineer", requiredSkills: ["typescript", "javascript", "python", "sql"], interestedSkills: ["nextjs", "data analysis"] },
  { id: "frontend-developer", requiredSkills: ["typescript", "javascript", "react"], interestedSkills: ["nextjs", "figma"] },
  { id: "data-analyst", requiredSkills: ["python", "sql", "data analysis"], interestedSkills: ["javascript", "typescript"] },
  { id: "product-manager", requiredSkills: ["product management", "communication"], interestedSkills: ["figma", "typescript"] },
  { id: "devops-engineer", requiredSkills: ["python", "sql", "javascript"], interestedSkills: ["data analysis"] },
  { id: "ui-ux-designer", requiredSkills: ["figma", "communication"], interestedSkills: ["product management", "typescript"] },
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

function getGapActions(userSkills) {
  const actions = [];
  const alreadyAdded = new Set(userSkills.map((s) => s.normalized_skill_name));
  for (const path of CAREER_PATHS) {
    const match = matchPath(userSkills, path);
    console.log(`Path ${path.id}: gaps =`, match.gaps, "requiredSkills =", path.requiredSkills);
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
  const result = actions.filter((a) => !seen.has(a.skill) && !seen.add(a.skill));
  console.log("After dedup, unique skills:", [...result].map(a => a.skill));
  return result;
}

const userSkills = [
  { normalized_skill_name: "typescript", skill_type: "Strength", proficiency_level: "Advanced" },
];

console.log("=== Debug: should return gap actions for missing skills ===");
console.log("userSkills:", userSkills);
const actions = getGapActions(userSkills);
console.log("actions.length:", actions.length);
console.log("actions:", JSON.stringify(actions, null, 2));
console.log("=== End debug ===");