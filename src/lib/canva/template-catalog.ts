import type { CanvaCanonicalFieldKey } from "./types";

export type CanvaTemplateSource = "brand_template" | "design";

export interface CanvaPresetDefinition {
  id: string;
  title: string;
  category: string;
  description: string;
  /** Locally served SVG preview so the browser works before Canva connect. */
  previewPath: string;
  expectedFields: CanvaCanonicalFieldKey[];
}

export interface CanvaStarterTemplate extends CanvaPresetDefinition {
  kind: CanvaTemplateSource;
  /** Canva brand template or design ID. Null until an admin publishes the preset. */
  canvaId: string | null;
  useTemplateUrl: string | null;
  configured: boolean;
}

interface StarterConfigEntry {
  id?: string;
  canvaId?: string;
  kind?: string;
  useTemplateUrl?: string;
}

/**
 * Curated Aptivio template catalog. These are presentation presets; each one is
 * connected to a real Canva brand template or design through environment config.
 *
 * Canva has no public API for copying templates from the Canva template library
 * into a user's account, so the Canva IDs must be supplied by the workspace
 * owner after publishing the templates in Canva.
 */
export const CANVA_TEMPLATE_PRESETS: CanvaPresetDefinition[] = [
  {
    id: "classic-professional",
    title: "Classic Professional",
    category: "Professional",
    description:
      "Timeless single-column layout with a strong header and clear section rules. Works well for most industries.",
    previewPath: "/canva-previews/classic-professional.svg",
    expectedFields: [
      "FULL_NAME",
      "HEADLINE",
      "EMAIL",
      "PHONE",
      "LOCATION",
      "SUMMARY",
      "EXPERIENCE",
      "EDUCATION",
      "SKILLS",
    ],
  },
  {
    id: "modern-sidebar",
    title: "Modern Sidebar",
    category: "Modern",
    description:
      "Two-column design with a tinted sidebar for contact details, skills, and languages, plus a wide experience column.",
    previewPath: "/canva-previews/modern-sidebar.svg",
    expectedFields: [
      "FULL_NAME",
      "HEADLINE",
      "EMAIL",
      "PHONE",
      "LOCATION",
      "SUMMARY",
      "EXPERIENCE",
      "EDUCATION",
      "SKILLS",
      "LANGUAGES",
      "LINKEDIN",
    ],
  },
  {
    id: "minimal-ats",
    title: "Minimal ATS",
    category: "ATS",
    description:
      "Plain single-column structure with standard headings, designed to stay readable for applicant tracking systems.",
    previewPath: "/canva-previews/minimal-ats.svg",
    expectedFields: [
      "FULL_NAME",
      "HEADLINE",
      "EMAIL",
      "PHONE",
      "LOCATION",
      "SUMMARY",
      "SKILLS",
      "EXPERIENCE",
      "EDUCATION",
      "CERTIFICATIONS",
    ],
  },
  {
    id: "creative-color-block",
    title: "Creative Color Block",
    category: "Creative",
    description:
      "Bold color header with a compact profile block, ideal for design, marketing, and content roles.",
    previewPath: "/canva-previews/creative-color-block.svg",
    expectedFields: [
      "FULL_NAME",
      "HEADLINE",
      "EMAIL",
      "PHONE",
      "LOCATION",
      "SUMMARY",
      "EXPERIENCE",
      "PROJECTS",
      "SKILLS",
      "WEBSITE",
    ],
  },
  {
    id: "executive-serif",
    title: "Executive Serif",
    category: "Executive",
    description:
      "Refined serif typography and a summary-first hierarchy for senior and leadership applications.",
    previewPath: "/canva-previews/executive-serif.svg",
    expectedFields: [
      "FULL_NAME",
      "HEADLINE",
      "EMAIL",
      "PHONE",
      "LOCATION",
      "SUMMARY",
      "EXPERIENCE",
      "ACHIEVEMENTS",
      "EDUCATION",
      "LINKEDIN",
    ],
  },
  {
    id: "tech-compact",
    title: "Tech Compact",
    category: "Tech",
    description:
      "Dense, scannable layout that gives skills and projects prominent placement for engineering roles.",
    previewPath: "/canva-previews/tech-compact.svg",
    expectedFields: [
      "FULL_NAME",
      "HEADLINE",
      "EMAIL",
      "PHONE",
      "LOCATION",
      "SKILLS",
      "EXPERIENCE",
      "PROJECTS",
      "GITHUB",
      "WEBSITE",
    ],
  },
  {
    id: "academic-cv",
    title: "Academic CV",
    category: "Academic",
    description:
      "Long-form academic structure with dedicated space for education, certifications, achievements, and publications.",
    previewPath: "/canva-previews/academic-cv.svg",
    expectedFields: [
      "FULL_NAME",
      "HEADLINE",
      "EMAIL",
      "LOCATION",
      "SUMMARY",
      "EDUCATION",
      "EXPERIENCE",
      "CERTIFICATIONS",
      "ACHIEVEMENTS",
      "LANGUAGES",
    ],
  },
  {
    id: "entry-level-fresh",
    title: "Entry-Level Fresh",
    category: "Entry Level",
    description:
      "Friendly, education-forward layout for students and early-career candidates with limited work history.",
    previewPath: "/canva-previews/entry-level-fresh.svg",
    expectedFields: [
      "FULL_NAME",
      "HEADLINE",
      "EMAIL",
      "PHONE",
      "LOCATION",
      "SUMMARY",
      "EDUCATION",
      "PROJECTS",
      "SKILLS",
      "ACHIEVEMENTS",
    ],
  },
];

function parseStarterConfig(
  raw: string | undefined
): { entries: Map<string, StarterConfigEntry>; error: string | null } {
  const entries = new Map<string, StarterConfigEntry>();
  if (!raw?.trim()) return { entries, error: null };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      entries,
      error: "CANVA_STARTER_TEMPLATES is not valid JSON.",
    };
  }

  if (Array.isArray(parsed)) {
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const entry = item as StarterConfigEntry;
      const id = typeof entry.id === "string" ? entry.id.trim() : "";
      if (id) entries.set(id, entry);
    }
    return { entries, error: null };
  }

  if (parsed && typeof parsed === "object") {
    for (const [id, value] of Object.entries(parsed)) {
      if (!value || typeof value !== "object") continue;
      entries.set(id, { ...(value as StarterConfigEntry), id });
    }
    return { entries, error: null };
  }

  return {
    entries,
    error: "CANVA_STARTER_TEMPLATES must be a JSON object or array.",
  };
}

function normalizeKind(value: string | undefined): CanvaTemplateSource {
  return value === "design" ? "design" : "brand_template";
}

/**
 * Resolves the curated catalog against environment configuration.
 * Missing or malformed config never throws; presets are simply marked unconfigured.
 */
export function resolveStarterTemplates(
  env: Record<string, string | undefined> = process.env
): CanvaStarterTemplate[] {
  const { entries } = parseStarterConfig(env.CANVA_STARTER_TEMPLATES);

  return CANVA_TEMPLATE_PRESETS.map((preset) => {
    const entry = entries.get(preset.id);
    const rawId =
      typeof entry?.canvaId === "string" ? entry.canvaId.trim() : "";
    const canvaId = rawId && rawId.length <= 120 ? rawId : null;
    const kind = normalizeKind(entry?.kind);
    const useTemplateUrl =
      typeof entry?.useTemplateUrl === "string" && entry.useTemplateUrl.trim()
        ? entry.useTemplateUrl.trim()
        : canvaId && kind === "design"
          ? `https://www.canva.com/design/${encodeURIComponent(canvaId)}/view`
          : null;

    return {
      ...preset,
      kind,
      canvaId,
      useTemplateUrl,
      configured: Boolean(canvaId),
    };
  });
}

export function getStarterTemplate(
  presetId: string,
  env: Record<string, string | undefined> = process.env
): CanvaStarterTemplate | null {
  return (
    resolveStarterTemplates(env).find((preset) => preset.id === presetId) || null
  );
}

export function getStarterCatalogStatus(
  env: Record<string, string | undefined> = process.env
): {
  configured: boolean;
  configuredCount: number;
  totalCount: number;
  error: string | null;
} {
  const { entries, error } = parseStarterConfig(env.CANVA_STARTER_TEMPLATES);
  const configuredCount = CANVA_TEMPLATE_PRESETS.filter((preset) => {
    const entry = entries.get(preset.id);
    const id = entry?.canvaId?.trim();
    return Boolean(id && id.length <= 120);
  }).length;

  return {
    configured: configuredCount > 0,
    configuredCount,
    totalCount: CANVA_TEMPLATE_PRESETS.length,
    error,
  };
}
