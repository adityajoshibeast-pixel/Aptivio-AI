import { z } from "zod";
import { getAiProvider } from "@/lib/ai/client";
import { getAuthenticatedUserContext } from "@/lib/assistant/get-user-context";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { resumeDataSchema } from "@/lib/validations/resume";
import { createDefaultResumeData } from "./defaults";
import type { ResumeData } from "@/types";

const resumeGenerationSchema = z.object({
  professionalSummary: z.string().trim().max(5000).default(""),
  skills: z.array(z.object({
    name: z.string().trim().min(1).max(100),
    proficiency: z.string().trim().max(40).default(""),
    years: z.number().nullable().optional(),
  })).max(200).default([]),
  missingInformation: z.array(z.string().max(300)).max(30).default([]),
});

const analysisSchema = z.object({
  overallAssessment: z.string().trim().min(1).max(1000),
  sectionFindings: z.array(z.object({
    section: z.string().trim().min(1).max(100),
    status: z.enum(["strong", "needs-work", "missing"]),
    finding: z.string().trim().min(1).max(1000),
  })).max(30),
  strengths: z.array(z.string().trim().min(1).max(500)).max(30),
  missingInformation: z.array(z.string().trim().min(1).max(500)).max(30),
  suggestions: z.array(z.string().trim().min(1).max(500)).max(30),
});

export type ResumeAnalysis = z.infer<typeof analysisSchema>;

const excludedAiFieldNames = new Set([
  "address",
  "email",
  "emailaddress",
  "fullname",
  "github",
  "githuburl",
  "linkedin",
  "linkedinurl",
  "personalwebsite",
  "personaldetails",
  "phone",
  "phonenumber",
  "website",
  "link",
  "credentialid",
]);

const emailPattern = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const urlPattern = /\b(?:https?:\/\/|www\.)[^\s<>()]+/gi;
const phonePattern = /(?<![\p{L}\p{N}])\+?\d[\d ().-]{5,}\d(?![\p{L}\p{N}])/gu;

function sanitizeAiText(value: string): string {
  return value
    .replace(emailPattern, "[email omitted]")
    .replace(urlPattern, "[link omitted]")
    .replace(phonePattern, (candidate) => {
      const digits = candidate.replace(/\D/g, "");
      const isYearRange = /^(?:19|20)\d{2}\s*[-–—]\s*(?:19|20)\d{2}$/.test(candidate.trim());
      return digits.length >= 7 && digits.length <= 15 && !isYearRange
        ? "[phone omitted]"
        : candidate;
    });
}

function sanitizeAiContext(value: unknown): unknown {
  if (typeof value === "string") return sanitizeAiText(value);
  if (Array.isArray(value)) return value.map(sanitizeAiContext);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !excludedAiFieldNames.has(key.replace(/[^a-z]/gi, "").toLowerCase()))
        .map(([key, child]) => [key, sanitizeAiContext(child)])
    );
  }
  return value;
}

function buildCareerResumeContext(resumeData: ResumeData) {
  return sanitizeAiContext({
    professionalHeadline: resumeData.personalDetails.headline,
    professionalSummary: resumeData.professionalSummary,
    education: resumeData.education,
    experience: resumeData.experience,
    projects: resumeData.projects,
    certifications: resumeData.certifications,
    achievements: resumeData.achievements,
    languages: resumeData.languages,
    skills: resumeData.skills,
    sections: resumeData.sections,
    customSections: resumeData.customSections,
  });
}

function extractJsonObject(content: string): unknown {
  const cleaned = content.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
  return JSON.parse(cleaned);
}

export async function generateResumeWithAi(
  firebaseUid: string,
  targetRole: string,
  templateId: string,
  additionalInstructions?: string
): Promise<{ resumeData: ResumeData; missingInformation: string[] }> {
  const supabase = getSupabaseAdmin();
  const [context, profileResult] = await Promise.all([
    getAuthenticatedUserContext(firebaseUid),
    supabase
      .from("user_profiles")
      .select("*")
      .eq("firebase_uid", firebaseUid)
      .maybeSingle(),
  ]);

  if (profileResult.error) throw profileResult.error;
  const profile = profileResult.data as Record<string, unknown> | null;
  const resumeData = createDefaultResumeData();

  resumeData.personalDetails = {
    fullName: typeof profile?.full_name === "string" ? profile.full_name : "",
    email: typeof profile?.email === "string" ? profile.email : "",
    phone: typeof profile?.phone === "string" ? profile.phone : "",
    location: [profile?.city, profile?.country].filter((value): value is string => typeof value === "string" && value.length > 0).join(", "),
    headline: typeof profile?.headline === "string" ? profile.headline : "",
    website: typeof profile?.personal_website === "string" ? profile.personal_website : "",
    linkedin: typeof profile?.linkedin_url === "string" ? profile.linkedin_url : "",
    github: typeof profile?.github_url === "string" ? profile.github_url : "",
  };
  resumeData.education = Array.isArray(profile?.education) ? profile.education as ResumeData["education"] : [];
  resumeData.experience = Array.isArray(profile?.work_experience) ? profile.work_experience as ResumeData["experience"] : [];
  resumeData.projects = Array.isArray(profile?.projects) ? profile.projects as ResumeData["projects"] : [];
  resumeData.certifications = Array.isArray(profile?.certifications) ? profile.certifications as ResumeData["certifications"] : [];
  resumeData.achievements = Array.isArray(profile?.achievements) ? profile.achievements as ResumeData["achievements"] : [];
  resumeData.languages = Array.isArray(profile?.languages) ? profile.languages as ResumeData["languages"] : [];
  resumeData.skills = context.skills.map((skill) => ({
    name: skill.display_name,
    proficiency: skill.proficiency_level,
    years: skill.years_of_experience,
  }));

  const systemPrompt = `You create accurate, editable resume content. Use only supplied profile and skill information.
Never invent qualifications, degrees, employment, projects, certifications, achievements, skills, or durations.
If information is missing, omit it and add the missing field to missingInformation.
Return only a JSON object with professionalSummary and skills. The summary must be based only on supplied facts.
Personal contact details are excluded from the supplied data. Never invent or request names, contact details, URLs, or social handles.
Do not claim ATS guarantees or hiring success.
Keep wording concise and professional.`;

  const factualContext = JSON.stringify(sanitizeAiContext({
    targetRole,
    templateId,
    professionalHeadline: resumeData.personalDetails.headline,
    education: resumeData.education,
    experience: resumeData.experience,
    projects: resumeData.projects,
    certifications: resumeData.certifications,
    achievements: resumeData.achievements,
    languages: resumeData.languages,
    skills: resumeData.skills,
  }));
  const safeAdditionalInstructions = additionalInstructions
    ? sanitizeAiText(additionalInstructions)
    : "";

  const result = await getAiProvider().chat([
    { role: "system", content: systemPrompt },
    { role: "user", content: `Generate resume enhancements for this supplied data:\n${factualContext}${safeAdditionalInstructions ? `\nAdditional user instructions:\n${safeAdditionalInstructions}` : ""}` },
  ]);

  const parsed = resumeGenerationSchema.safeParse(extractJsonObject(result.content));
  if (!parsed.success) throw new Error("The AI provider returned invalid resume data.");

  const allowedSkillNames = new Set(resumeData.skills.map((skill) => skill.name.toLowerCase()));
  resumeData.professionalSummary = parsed.data.professionalSummary;
  resumeData.skills = parsed.data.skills.filter((skill) =>
    allowedSkillNames.has(skill.name.toLowerCase())
  );

  resumeDataSchema.parse(resumeData);
  return {
    resumeData,
    missingInformation: parsed.data.missingInformation,
  };
}

export async function analyzeResumeWithAi(
  resumeData: ResumeData,
  jobDescription?: string,
  targetRole?: string
): Promise<ResumeAnalysis> {
  const systemPrompt = `You analyze resume readability and completeness using supplied resume text.
Personal contact details are excluded from the supplied data. Do not infer or request names, contact details, URLs, or social handles.
Do not give hiring guarantees or claim an ATS score.
Identify actionable findings and missing information.
Return only a JSON object with:
overallAssessment, sectionFindings, strengths, missingInformation, suggestions.
Section findings must contain section, status ("strong", "needs-work", "missing"), and finding.`;

  const result = await getAiProvider().chat([
    { role: "system", content: systemPrompt },
    { role: "user", content: JSON.stringify(sanitizeAiContext({
      targetRole: targetRole || "",
      jobDescription: jobDescription || "",
      resumeData: buildCareerResumeContext(resumeData),
    })) },
  ]);

  const parsed = analysisSchema.safeParse(extractJsonObject(result.content));
  if (!parsed.success) throw new Error("The AI provider returned invalid resume analysis.");
  return parsed.data;
}
