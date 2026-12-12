import type { ResumeData } from "@/types";
import {
  CANVA_CANONICAL_FIELDS,
  type CanvaCanonicalFieldKey,
  type CanvaDatasetResponse,
  type CanvaMappingResult,
} from "./types";

const RECOMMENDED_SECTION_CHAR_LIMIT = 1500;

/**
 * Template field names used by Canva are free-form. Aliases let us match the
 * common naming conventions without asking users to rename or re-tag fields.
 * Keys are normalized with normalizeFieldName().
 */
const FIELD_ALIASES: Record<string, CanvaCanonicalFieldKey> = {
  NAME: "FULL_NAME",
  FULLNAME: "FULL_NAME",
  CANDIDATE_NAME: "FULL_NAME",
  YOUR_NAME: "FULL_NAME",

  EMAIL: "EMAIL",
  EMAIL_ADDRESS: "EMAIL",
  E_MAIL: "EMAIL",
  MAIL: "EMAIL",

  PHONE: "PHONE",
  PHONE_NUMBER: "PHONE",
  MOBILE: "PHONE",
  MOBILE_NUMBER: "PHONE",
  TELEPHONE: "PHONE",
  CONTACT_NUMBER: "PHONE",

  LOCATION: "LOCATION",
  ADDRESS: "LOCATION",
  CITY: "LOCATION",
  CITY_STATE: "LOCATION",
  CITY_AND_STATE: "LOCATION",

  HEADLINE: "HEADLINE",
  JOB_TITLE: "HEADLINE",
  TITLE: "HEADLINE",
  ROLE: "HEADLINE",
  PROFESSIONAL_TITLE: "HEADLINE",

  SUMMARY: "SUMMARY",
  PROFESSIONAL_SUMMARY: "SUMMARY",
  CAREER_SUMMARY: "SUMMARY",
  PROFILE: "SUMMARY",
  ABOUT: "SUMMARY",
  ABOUT_ME: "SUMMARY",
  OBJECTIVE: "SUMMARY",

  SKILLS: "SKILLS",
  SKILL: "SKILLS",
  CORE_SKILLS: "SKILLS",
  KEY_SKILLS: "SKILLS",
  TECHNICAL_SKILLS: "SKILLS",

  EXPERIENCE: "EXPERIENCE",
  WORK_EXPERIENCE: "EXPERIENCE",
  PROFESSIONAL_EXPERIENCE: "EXPERIENCE",
  EMPLOYMENT: "EXPERIENCE",
  EMPLOYMENT_HISTORY: "EXPERIENCE",
  WORK_HISTORY: "EXPERIENCE",

  EDUCATION: "EDUCATION",
  ACADEMICS: "EDUCATION",
  ACADEMIC_BACKGROUND: "EDUCATION",
  EDUCATION_HISTORY: "EDUCATION",

  PROJECTS: "PROJECTS",
  PROJECT: "PROJECTS",
  PERSONAL_PROJECTS: "PROJECTS",
  SELECTED_PROJECTS: "PROJECTS",

  CERTIFICATIONS: "CERTIFICATIONS",
  CERTIFICATION: "CERTIFICATIONS",
  CERTIFICATES: "CERTIFICATIONS",
  LICENSES: "CERTIFICATIONS",

  ACHIEVEMENTS: "ACHIEVEMENTS",
  AWARDS: "ACHIEVEMENTS",
  HONORS: "ACHIEVEMENTS",
  ACCOMPLISHMENTS: "ACHIEVEMENTS",

  LANGUAGES: "LANGUAGES",
  LANGUAGE: "LANGUAGES",

  WEBSITE: "WEBSITE",
  PORTFOLIO: "WEBSITE",
  WEBSITE_URL: "WEBSITE",
  PORTFOLIO_URL: "WEBSITE",

  LINKEDIN: "LINKEDIN",
  LINKEDIN_URL: "LINKEDIN",
  LINKEDIN_PROFILE: "LINKEDIN",

  GITHUB: "GITHUB",
  GITHUB_URL: "GITHUB",
  GITHUB_PROFILE: "GITHUB",
};

const STRIPPABLE_TOKENS = new Set(["TEXT", "FIELD", "DATA", "VALUE"]);

export interface CanvaFieldMappingOptions {
  /**
   * Manual mapping overrides keyed by the Canva template field name.
   * Use a canonical field key to map a field manually, or null to skip it.
   */
  overrides?: Record<string, string | null>;
  /** Maximum recommended characters before a layout-overflow warning. */
  charLimit?: number;
}

export interface CanvaFieldMapping extends CanvaMappingResult {
  /** Resume field values that no template field could receive. */
  missingTemplateFields: string[];
}

export function normalizeFieldName(value: string): string {
  const normalized = value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_+/g, "_");
  const tokens = normalized.split("_").filter(Boolean);
  const stripped =
    tokens.length > 1 ? tokens.filter((token) => !STRIPPABLE_TOKENS.has(token)) : tokens;
  return (stripped.length ? stripped : tokens).join("_");
}

function formatDateRange(start?: string, end?: string, current?: boolean): string {
  const left = start?.trim() || "";
  const right = current ? "Present" : end?.trim() || "";
  return [left, right].filter(Boolean).join(" – ");
}

interface CanonicalValues {
  values: Record<CanvaCanonicalFieldKey, string>;
  customSections: Record<string, string>;
}

export function buildCanvaCanonicalValues(resumeData: ResumeData): CanonicalValues {
  const p = resumeData.personalDetails;

  const experienceLines = resumeData.experience.map((item) => {
    const header = [item.position, item.company].filter(Boolean).join(" — ");
    const meta = [
      formatDateRange(item.startDate, item.endDate, item.current),
      item.location,
    ]
      .filter(Boolean)
      .join(" | ");
    return [header, meta, item.description].filter(Boolean).join("\n");
  });

  const educationLines = resumeData.education.map((item) => {
    const header = [item.degree, item.field].filter(Boolean).join(" in ");
    const dates = formatDateRange(item.startDate, item.endDate);
    return [item.institution, header, dates, item.description]
      .filter(Boolean)
      .join("\n");
  });

  const projectLines = resumeData.projects.map((item) => {
    const header = [item.name, item.role].filter(Boolean).join(" — ");
    const dates = formatDateRange(item.startDate, item.endDate);
    return [header, dates, item.link, item.description]
      .filter(Boolean)
      .join("\n");
  });

  const certificationLines = resumeData.certifications.map((item) =>
    [
      item.name,
      item.issuer,
      item.issueDate,
      item.credentialId,
      item.link,
    ]
      .filter(Boolean)
      .join(" | ")
  );

  const achievementLines = resumeData.achievements.map((item) =>
    [item.title, item.date, item.description].filter(Boolean).join(" | ")
  );

  const languageLines = resumeData.languages.map((item) =>
    [item.name, item.proficiency].filter(Boolean).join(" — ")
  );

  const skillsText = resumeData.skills
    .map((skill) => {
      const extras = [
        skill.proficiency,
        typeof skill.years === "number" ? `${skill.years}y` : "",
      ].filter(Boolean);
      return extras.length ? `${skill.name} (${extras.join(", ")})` : skill.name;
    })
    .join(", ");

  const customSections: Record<string, string> = {};
  for (const section of resumeData.customSections) {
    const title = normalizeFieldName(section.title || "");
    if (title && section.content?.trim()) {
      customSections[title] = section.content.trim();
    }
  }

  return {
    values: {
      FULL_NAME: p.fullName || "",
      EMAIL: p.email || "",
      PHONE: p.phone || "",
      LOCATION: p.location || "",
      HEADLINE: p.headline || "",
      SUMMARY: resumeData.professionalSummary || "",
      SKILLS: skillsText,
      EXPERIENCE: experienceLines.join("\n\n"),
      EDUCATION: educationLines.join("\n\n"),
      PROJECTS: projectLines.join("\n\n"),
      CERTIFICATIONS: certificationLines.join("\n\n"),
      ACHIEVEMENTS: achievementLines.join("\n\n"),
      LANGUAGES: languageLines.join("\n\n"),
      WEBSITE: p.website || "",
      LINKEDIN: p.linkedin || "",
      GITHUB: p.github || "",
    },
    customSections,
  };
}

function matchCanonicalField(
  fieldName: string,
  customSections: Record<string, string>
): CanvaCanonicalFieldKey | string | null {
  const normalized = normalizeFieldName(fieldName);
  if (!normalized) return null;
  if ((CANVA_CANONICAL_FIELDS as readonly string[]).includes(normalized)) {
    return normalized as CanvaCanonicalFieldKey;
  }
  if (FIELD_ALIASES[normalized]) return FIELD_ALIASES[normalized];
  if (Object.hasOwn(customSections, normalized)) return normalized;
  return null;
}

function resolveValue(
  match: CanvaCanonicalFieldKey | string,
  canonical: CanonicalValues
): string {
  if (Object.hasOwn(canonical.customSections, match)) {
    return canonical.customSections[match];
  }
  return canonical.values[match as CanvaCanonicalFieldKey] || "";
}

/**
 * Maps Aptivio resume data into any Canva Autofill dataset by name rather than
 * by a fixed field list. This supports curated Aptivio templates as well as
 * templates users already own in Canva.
 *
 * - Missing template fields and incompatible field types are reported, not thrown.
 * - Text is never truncated; long sections only raise a layout warning.
 * - Custom resume sections match template fields with the same name.
 */
export function mapResumeToCanvaDataset(
  resumeData: ResumeData,
  datasetResponse?: CanvaDatasetResponse,
  options: CanvaFieldMappingOptions = {}
): CanvaFieldMapping {
  const warnings: string[] = [];
  const charLimit = options.charLimit ?? RECOMMENDED_SECTION_CHAR_LIMIT;
  const canonical = buildCanvaCanonicalValues(resumeData);
  const overrides = options.overrides || {};

  const data: Record<string, { type: "text"; text: string }> = {};
  const mappedFields: string[] = [];
  const fieldMap: Record<string, string> = {};
  const unmappedDatasetFields: string[] = [];
  const emptyFields: string[] = [];
  const mismatchedFieldTypes: CanvaMappingResult["mismatchedFieldTypes"] = [];
  const mappedCanonical = new Set<string>();

  const dataset = datasetResponse?.dataset;
  const datasetFields = dataset ? Object.entries(dataset) : [];

  if (datasetResponse) {
    for (const [fieldName, definition] of datasetFields) {
      const override = Object.hasOwn(overrides, fieldName)
        ? overrides[fieldName]
        : undefined;
      const match =
        override === null
          ? null
          : override && typeof override === "string"
            ? (CANVA_CANONICAL_FIELDS as readonly string[]).includes(override) ||
              Object.hasOwn(canonical.customSections, override)
              ? override
              : null
            : matchCanonicalField(fieldName, canonical.customSections);

      if (!match) {
        unmappedDatasetFields.push(fieldName);
        continue;
      }

      const value = resolveValue(match, canonical);
      const type = definition?.type || "text";

      if (type !== "text") {
        if (value) {
          mismatchedFieldTypes.push({
            field: fieldName,
            expectedType: "text",
            actualType: type,
          });
          mappedCanonical.add(match);
        }
        unmappedDatasetFields.push(fieldName);
        continue;
      }

      if (!value) {
        emptyFields.push(fieldName);
        mappedCanonical.add(match);
        continue;
      }

      data[fieldName] = { type: "text", text: value };
      mappedFields.push(fieldName);
      fieldMap[fieldName] = match;
      mappedCanonical.add(match);
    }
  } else {
    // No dataset supplied: map every canonical field that has content.
    for (const key of CANVA_CANONICAL_FIELDS) {
      const value = canonical.values[key];
      if (!value) continue;
      data[key] = { type: "text", text: value };
      mappedFields.push(key);
      fieldMap[key] = key;
      mappedCanonical.add(key);
    }
    for (const [key, value] of Object.entries(canonical.customSections)) {
      data[key] = { type: "text", text: value };
      mappedFields.push(key);
      mappedCanonical.add(key);
    }
  }

  const missingTemplateFields = datasetResponse
    ? CANVA_CANONICAL_FIELDS.filter(
        (key) =>
          Boolean(canonical.values[key]) && !mappedCanonical.has(key)
      )
    : [];

  if (resumeData.experience.length > 1) {
    warnings.push(
      `Experience contains ${resumeData.experience.length} entries combined into a single EXPERIENCE text field; verify layout overflow in Canva.`
    );
  }
  if (resumeData.education.length > 1) {
    warnings.push(
      `Education contains ${resumeData.education.length} entries combined into a single EDUCATION text field; verify layout overflow in Canva.`
    );
  }
  if (resumeData.projects.length > 1) {
    warnings.push(
      `Projects contains ${resumeData.projects.length} entries combined into a single PROJECTS text field; verify layout overflow in Canva.`
    );
  }

  for (const [fieldName, value] of Object.entries(data)) {
    if (value.text.length > charLimit) {
      warnings.push(
        `${fieldName} is ${value.text.length} characters (above ${charLimit}); text was NOT truncated, but check Canva overflow.`
      );
    }
  }

  const textDatasetFields = datasetFields.filter(
    ([, def]) => (def?.type || "text") === "text"
  );
  const mappedTextFields = textDatasetFields.filter(
    ([fieldName]) => Boolean(data[fieldName])
  ).length;
  const coverage =
    textDatasetFields.length > 0
      ? Number((mappedTextFields / textDatasetFields.length).toFixed(2))
      : mappedFields.length > 0
        ? 1
        : 0;

  const textUnmapped = unmappedDatasetFields.filter(
    (field) => (dataset?.[field]?.type || "text") === "text"
  );
  if (textUnmapped.length > 0) {
    warnings.push(
      `${textUnmapped.length} template field(s) could not be matched to Aptivio resume data and will be left unchanged: ${textUnmapped.join(", ")}.`
    );
  }

  return {
    data,
    mappedFields,
    missingTemplateFields,
    mismatchedFieldTypes,
    fieldMap,
    unmappedDatasetFields,
    emptyFields,
    coverage,
    warnings,
  };
}

/**
 * Backwards-compatible entry point retained for existing callers and tests.
 */
export function mapResumeToCanvaFields(
  resumeData: ResumeData,
  datasetResponse?: CanvaDatasetResponse,
  options?: CanvaFieldMappingOptions
): CanvaMappingResult {
  return mapResumeToCanvaDataset(resumeData, datasetResponse, options);
}
