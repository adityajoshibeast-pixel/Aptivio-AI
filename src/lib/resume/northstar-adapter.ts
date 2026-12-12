import type { ResumeData } from "@/types";

export interface NorthstarContactItem {
  label: string;
  value: string;
  href?: string;
}

export interface NorthstarExperienceItem {
  id: string;
  role: string;
  company: string;
  location: string;
  dates: string;
  bullets: string[];
}

export interface NorthstarEducationItem {
  id: string;
  degree: string;
  school: string;
  dates: string;
  description: string;
}

export interface NorthstarSkillItem {
  name: string;
  meta: string;
}

export interface NorthstarProjectItem {
  id: string;
  name: string;
  detail: string;
  dates: string;
  link: string;
  href?: string;
  description: string;
}

export interface NorthstarCertificationItem {
  id: string;
  name: string;
  issuer: string;
  issueDate: string;
  credentialId: string;
  link: string;
  href?: string;
}

export interface NorthstarAchievementItem {
  id: string;
  title: string;
  date: string;
  description: string;
}

export interface NorthstarLanguageItem {
  id: string;
  name: string;
  proficiency: string;
}

export interface NorthstarCustomSection {
  id: string;
  title: string;
  content: string;
}

export type NorthstarSectionId =
  | "summary"
  | "experience"
  | "education"
  | "skills"
  | "projects"
  | "certifications"
  | "achievements"
  | "languages";

export interface NorthstarSectionConfig {
  id: NorthstarSectionId;
  title: string;
  enabled: boolean;
  order: number;
}

export interface NorthstarResumeModel {
  personal: {
    name: string;
    title: string;
    contacts: NorthstarContactItem[];
  };
  summary: string;
  experience: NorthstarExperienceItem[];
  education: NorthstarEducationItem[];
  skills: NorthstarSkillItem[];
  projects: NorthstarProjectItem[];
  certifications: NorthstarCertificationItem[];
  achievements: NorthstarAchievementItem[];
  languages: NorthstarLanguageItem[];
  customSections: NorthstarCustomSection[];
  sections: NorthstarSectionConfig[];
}

const DEFAULT_SECTION_TITLES: Record<NorthstarSectionId, string> = {
  summary: "Summary",
  experience: "Experience",
  education: "Education",
  skills: "Skills",
  projects: "Projects",
  certifications: "Certifications",
  achievements: "Achievements",
  languages: "Languages",
};

const DEFAULT_SECTION_ORDER: NorthstarSectionId[] = [
  "summary",
  "experience",
  "projects",
  "education",
  "skills",
  "certifications",
  "achievements",
  "languages",
];

function safeHref(raw?: string): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^mailto:/i.test(trimmed)) return trimmed;
  // Disallow javascript:, data:, vbscript:
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return undefined;
  return `https://${trimmed}`;
}

export function formatDateRange(
  start?: string,
  end?: string,
  current?: boolean
): string {
  const s = start?.trim() || "";
  const e = current ? "Present" : end?.trim() || "";
  return [s, e].filter(Boolean).join(" — ");
}

export function splitDescriptionBullets(description?: string): string[] {
  if (!description) return [];
  return description
    .split(/\r?\n+/)
    .map((line) => line.replace(/^[\s•\-*–—]+/, "").trim())
    .filter(Boolean);
}

/**
 * Pure, non-mutating adapter from Aptivio's canonical ResumeData into the
 * Northstar template view model. Preserves all fields (including GitHub,
 * education descriptions, skill proficiency/years, project dates/links,
 * certification credential IDs/links, section visibility/ordering, and custom sections).
 */
export function adaptResumeToNorthstar(data: ResumeData): NorthstarResumeModel {
  const p = data.personalDetails;
  const contacts: NorthstarContactItem[] = [];

  if (p.email?.trim()) {
    const cleanEmail = p.email.trim().replace(/[\r\n]/g, "");
    contacts.push({
      label: "Email",
      value: cleanEmail,
      href: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
        ? `mailto:${cleanEmail}`
        : undefined,
    });
  }
  if (p.phone?.trim()) {
    contacts.push({ label: "Phone", value: p.phone.trim() });
  }
  if (p.location?.trim()) {
    contacts.push({ label: "Location", value: p.location.trim() });
  }
  if (p.linkedin?.trim()) {
    contacts.push({
      label: "LinkedIn",
      value: p.linkedin.trim(),
      href: safeHref(p.linkedin),
    });
  }
  if (p.github?.trim()) {
    contacts.push({
      label: "GitHub",
      value: p.github.trim(),
      href: safeHref(p.github),
    });
  }
  if (p.website?.trim()) {
    contacts.push({
      label: "Website",
      value: p.website.trim(),
      href: safeHref(p.website),
    });
  }

  const knownIds = new Set<string>(DEFAULT_SECTION_ORDER);
  const incomingSections = (data.sections || []).filter((s) =>
    knownIds.has(s.id)
  );
  const seen = new Set(incomingSections.map((s) => s.id));
  const mergedSections: NorthstarSectionConfig[] = [
    ...incomingSections.map((s) => ({
      id: s.id as NorthstarSectionId,
      title: s.title?.trim() || DEFAULT_SECTION_TITLES[s.id as NorthstarSectionId],
      enabled: Boolean(s.enabled),
      order: s.order,
    })),
    ...DEFAULT_SECTION_ORDER.filter((id) => !seen.has(id)).map((id, idx) => ({
      id,
      title: DEFAULT_SECTION_TITLES[id],
      enabled: true,
      order: 100 + idx,
    })),
  ].sort((a, b) => a.order - b.order);

  return {
    personal: {
      name: p.fullName?.trim() || "",
      title: p.headline?.trim() || "",
      contacts,
    },
    summary: data.professionalSummary?.trim() || "",
    experience: (data.experience || [])
      .filter(
        (item) =>
          item.position?.trim() ||
          item.company?.trim() ||
          item.description?.trim()
      )
      .map((item, idx) => ({
        id: item.id || `exp-${idx}`,
        role: item.position?.trim() || "",
        company: item.company?.trim() || "",
        location: item.location?.trim() || "",
        dates: formatDateRange(item.startDate, item.endDate, item.current),
        bullets: splitDescriptionBullets(item.description),
      })),
    education: (data.education || [])
      .filter(
        (item) =>
          item.institution?.trim() ||
          item.degree?.trim() ||
          item.field?.trim() ||
          item.description?.trim()
      )
      .map((item, idx) => ({
        id: item.id || `edu-${idx}`,
        degree: [item.degree?.trim(), item.field?.trim()]
          .filter(Boolean)
          .join(", "),
        school: item.institution?.trim() || "",
        dates: formatDateRange(item.startDate, item.endDate),
        description: item.description?.trim() || "",
      })),
    skills: (data.skills || [])
      .filter((skill) => skill.name?.trim())
      .map((skill) => {
        const metaParts: string[] = [];
        if (skill.proficiency?.trim()) metaParts.push(skill.proficiency.trim());
        if (typeof skill.years === "number" && skill.years >= 0) {
          metaParts.push(`${skill.years}y`);
        }
        return {
          name: skill.name.trim(),
          meta: metaParts.join(" · "),
        };
      }),
    projects: (data.projects || [])
      .filter(
        (item) =>
          item.name?.trim() ||
          item.role?.trim() ||
          item.description?.trim() ||
          item.link?.trim()
      )
      .map((item, idx) => ({
        id: item.id || `proj-${idx}`,
        name: item.name?.trim() || "",
        detail: item.role?.trim() || "",
        dates: formatDateRange(item.startDate, item.endDate),
        link: item.link?.trim() || "",
        href: safeHref(item.link),
        description: item.description?.trim() || "",
      })),
    certifications: (data.certifications || [])
      .filter((item) => item.name?.trim() || item.issuer?.trim())
      .map((item, idx) => ({
        id: item.id || `cert-${idx}`,
        name: item.name?.trim() || "",
        issuer: item.issuer?.trim() || "",
        issueDate: item.issueDate?.trim() || "",
        credentialId: item.credentialId?.trim() || "",
        link: item.link?.trim() || "",
        href: safeHref(item.link),
      })),
    achievements: (data.achievements || [])
      .filter((item) => item.title?.trim() || item.description?.trim())
      .map((item, idx) => ({
        id: item.id || `ach-${idx}`,
        title: item.title?.trim() || "",
        date: item.date?.trim() || "",
        description: item.description?.trim() || "",
      })),
    languages: (data.languages || [])
      .filter((item) => item.name?.trim())
      .map((item, idx) => ({
        id: item.id || `lang-${idx}`,
        name: item.name.trim(),
        proficiency: item.proficiency?.trim() || "",
      })),
    customSections: (data.customSections || [])
      .filter((item) => item.title?.trim() || item.content?.trim())
      .map((item, idx) => ({
        id: item.id || `custom-${idx}`,
        title: item.title?.trim() || "Additional Information",
        content: item.content?.trim() || "",
      })),
    sections: mergedSections,
  };
}
