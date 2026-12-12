import type {
  AtsClassification,
  ResumeTemplateDefinition,
  TemplateCollection,
} from "./types";

const allSections = [
  "personalDetails",
  "professionalSummary",
  "skills",
  "education",
  "experience",
  "projects",
  "certifications",
  "achievements",
  "languages",
  "customSections",
] as const;

type TemplateSeed = Omit<
  ResumeTemplateDefinition,
  "colors" | "typography" | "page" | "supportedOptionalSections"
> & {
  colors: ResumeTemplateDefinition["colors"];
  typography: ResumeTemplateDefinition["typography"];
};

const templateSeeds = [
  {
    id: "executive-edge",
    name: "Executive Edge",
    collection: "modern-professional",
    description: "A confident split layout balancing a compact credentials rail with a spacious career narrative.",
    targetRoles: ["Management", "Finance", "Operations", "Consulting"],
    atsClassification: "structured",
    colors: { primary: "#17365D", accent: "#3478B8", background: "#FFFFFF", surface: "#F1F5F9", text: "#243247", muted: "#607086", divider: "#D7E0EA" },
    typography: { heading: "Montserrat", body: "Inter", fallback: "Arial, Helvetica, sans-serif" },
    layout: "sidebar-30-main-70",
    headerStyle: "compact-left-identity",
    sectionStyle: "uppercase-rule",
    preview: { label: "Split executive layout", composition: "30% sidebar / 70% main" },
  },
  {
    id: "modern-horizon",
    name: "Modern Horizon",
    collection: "modern-professional",
    description: "A single-column resume with a distinctive teal identity panel and clear chronological sections.",
    targetRoles: ["Product", "Marketing", "Technology", "Business"],
    atsClassification: "structured",
    colors: { primary: "#087F8C", accent: "#253238", background: "#FFFFFF", surface: "#E9F5F5", text: "#253238", muted: "#657579", divider: "#C9DFE0" },
    typography: { heading: "Lato", body: "Inter", fallback: "Arial, Helvetica, sans-serif" },
    layout: "single-column",
    headerStyle: "teal-identity-panel",
    sectionStyle: "teal-label-rule",
    preview: { label: "Teal identity panel", composition: "Single column" },
  },
  {
    id: "prestige",
    name: "Prestige",
    collection: "modern-professional",
    description: "An ivory editorial treatment with a prominent serif identity and achievement-led experience.",
    targetRoles: ["Leadership", "Legal", "Communications", "Consulting"],
    atsClassification: "structured",
    colors: { primary: "#7B263D", accent: "#9B5264", background: "#FAF8F3", surface: "#F1ECE5", text: "#302B2C", muted: "#666666", divider: "#DED5D0" },
    typography: { heading: "Merriweather", body: "Lato", fallback: "Georgia, 'Times New Roman', serif" },
    layout: "editorial-single-column",
    headerStyle: "serif-centered-name",
    sectionStyle: "editorial-small-caps",
    preview: { label: "Ivory editorial", composition: "Single column" },
  },
  {
    id: "blue-matrix",
    name: "Blue Matrix",
    collection: "modern-professional",
    description: "A structured blue grid with geometric section labels and a compact supporting column.",
    targetRoles: ["Technology", "Engineering", "Analytics", "Product"],
    atsClassification: "structured",
    colors: { primary: "#3157C8", accent: "#6E88DE", background: "#FFFFFF", surface: "#EAF0FF", text: "#202B49", muted: "#64708C", divider: "#CDD8F7" },
    typography: { heading: "Poppins", body: "Source Sans 3", fallback: "Arial, Helvetica, sans-serif" },
    layout: "grid-sidebar-34-main-66",
    headerStyle: "geometric-left-block",
    sectionStyle: "blue-block-label",
    preview: { label: "Geometric blue grid", composition: "34% sidebar / 66% main" },
  },
  {
    id: "elevate",
    name: "Elevate",
    collection: "modern-professional",
    description: "A calm green single-column design with timeline-inspired work history.",
    targetRoles: ["Sustainability", "Healthcare", "Education", "Operations"],
    atsClassification: "structured",
    colors: { primary: "#246B50", accent: "#5B9278", background: "#FFFFFF", surface: "#EAF3ED", text: "#263B32", muted: "#66776E", divider: "#D3E2D8" },
    typography: { heading: "Inter", body: "Lato", fallback: "Arial, Helvetica, sans-serif" },
    layout: "timeline-single-column",
    headerStyle: "green-rule-header",
    sectionStyle: "timeline-marker",
    preview: { label: "Green career timeline", composition: "Single column" },
  },
  {
    id: "pure-ats",
    name: "Pure ATS",
    collection: "minimal-ats",
    description: "A plain single-column document using conventional headings and a straightforward reading order.",
    targetRoles: ["All professional roles"],
    atsClassification: "ats-first",
    colors: { primary: "#161616", accent: "#626262", background: "#FFFFFF", surface: "#FFFFFF", text: "#161616", muted: "#626262", divider: "#D4D4D4" },
    typography: { heading: "Arial", body: "Arial", fallback: "Arial, Helvetica, sans-serif" },
    layout: "single-column",
    headerStyle: "left-aligned-plain",
    sectionStyle: "standard-bold-heading",
    preview: { label: "Plain text-first", composition: "Single column" },
  },
  {
    id: "clearline",
    name: "Clearline",
    collection: "minimal-ats",
    description: "A clean single-column resume with restrained thin dividers and consistent spacing.",
    targetRoles: ["All professional roles"],
    atsClassification: "ats-first",
    colors: { primary: "#303030", accent: "#858585", background: "#FFFFFF", surface: "#FFFFFF", text: "#303030", muted: "#707070", divider: "#D8D8D8" },
    typography: { heading: "Inter", body: "Inter", fallback: "Arial, Helvetica, sans-serif" },
    layout: "single-column",
    headerStyle: "inline-contact",
    sectionStyle: "thin-section-divider",
    preview: { label: "Thin divider system", composition: "Single column" },
  },
  {
    id: "classic-standard",
    name: "Classic Standard",
    collection: "minimal-ats",
    description: "A traditional resume with centered identity and familiar section order.",
    targetRoles: ["Education", "Public sector", "Administration", "Legal"],
    atsClassification: "ats-first",
    colors: { primary: "#202020", accent: "#555555", background: "#FFFFFF", surface: "#FFFFFF", text: "#202020", muted: "#686868", divider: "#D0D0D0" },
    typography: { heading: "Georgia", body: "Arial", fallback: "Georgia, 'Times New Roman', serif" },
    layout: "single-column",
    headerStyle: "centered-traditional",
    sectionStyle: "classic-rule-heading",
    preview: { label: "Traditional centered header", composition: "Single column" },
  },
  {
    id: "mono-focus",
    name: "Mono Focus",
    collection: "minimal-ats",
    description: "Strong typographic contrast and a restrained monochrome hierarchy.",
    targetRoles: ["Technology", "Design", "Research", "Operations"],
    atsClassification: "ats-first",
    colors: { primary: "#292929", accent: "#777777", background: "#FFFFFF", surface: "#F5F5F5", text: "#292929", muted: "#707070", divider: "#D9D9D9" },
    typography: { heading: "Roboto", body: "Inter", fallback: "Arial, Helvetica, sans-serif" },
    layout: "single-column",
    headerStyle: "large-type-left",
    sectionStyle: "monochrome-weight-hierarchy",
    preview: { label: "Bold monochrome type", composition: "Single column" },
  },
  {
    id: "essential",
    name: "Essential",
    collection: "minimal-ats",
    description: "A compact, conventional layout designed to keep core career facts easy to scan.",
    targetRoles: ["All professional roles"],
    atsClassification: "ats-first",
    colors: { primary: "#1D2B44", accent: "#64748B", background: "#FFFFFF", surface: "#F8FAFC", text: "#253247", muted: "#64748B", divider: "#D8DEE8" },
    typography: { heading: "Source Sans 3", body: "Source Sans 3", fallback: "Arial, Helvetica, sans-serif" },
    layout: "compact-single-column",
    headerStyle: "compact-contact-row",
    sectionStyle: "compact-standard-heading",
    preview: { label: "Compact essentials", composition: "Single column" },
  },
  {
    id: "the-executive",
    name: "The Executive",
    collection: "corporate-executive",
    description: "An executive single-column format emphasizing leadership scope and measurable achievements.",
    targetRoles: ["Executive", "Director", "General management", "Board leadership"],
    atsClassification: "structured",
    colors: { primary: "#101D32", accent: "#B89B62", background: "#FFFFFF", surface: "#F6F4EF", text: "#202938", muted: "#687181", divider: "#DED8CB" },
    typography: { heading: "Playfair Display", body: "Inter", fallback: "Georgia, 'Times New Roman', serif" },
    layout: "executive-single-column",
    headerStyle: "executive-nameplate",
    sectionStyle: "gold-rule-heading",
    preview: { label: "Navy and gold executive", composition: "Single column" },
  },
  {
    id: "corporate-authority",
    name: "Corporate Authority",
    collection: "corporate-executive",
    description: "A business-oriented two-column layout that separates credentials from career history.",
    targetRoles: ["Corporate leadership", "Finance", "Operations", "Consulting"],
    atsClassification: "structured",
    colors: { primary: "#292D32", accent: "#718096", background: "#FFFFFF", surface: "#F1F3F5", text: "#292D32", muted: "#68727F", divider: "#D8DDE2" },
    typography: { heading: "Lato", body: "Inter", fallback: "Arial, Helvetica, sans-serif" },
    layout: "sidebar-32-main-68",
    headerStyle: "left-aligned-corporate",
    sectionStyle: "steel-label-heading",
    preview: { label: "Corporate two-column", composition: "32% sidebar / 68% main" },
  },
  {
    id: "strategic-consultant",
    name: "Strategic Consultant",
    collection: "corporate-executive",
    description: "A structured engagement-led document for presenting client work and business impact.",
    targetRoles: ["Management consulting", "Strategy", "Transformation", "Advisory"],
    atsClassification: "structured",
    colors: { primary: "#243B63", accent: "#2D9C95", background: "#FFFFFF", surface: "#F1F5F8", text: "#253247", muted: "#68778B", divider: "#D6E0E8" },
    typography: { heading: "Montserrat", body: "Source Sans 3", fallback: "Arial, Helvetica, sans-serif" },
    layout: "engagement-led-single-column",
    headerStyle: "strategy-band",
    sectionStyle: "teal-impact-heading",
    preview: { label: "Engagement and impact", composition: "Single column" },
  },
  {
    id: "legacy",
    name: "Legacy",
    collection: "corporate-executive",
    description: "An editorial leadership profile using a warm cream field and restrained bronze details.",
    targetRoles: ["Senior leadership", "Legal", "Finance", "Public service"],
    atsClassification: "structured",
    colors: { primary: "#202020", accent: "#A68A64", background: "#F6F1E7", surface: "#EEE7DA", text: "#282624", muted: "#706B64", divider: "#D8CCB9" },
    typography: { heading: "Merriweather", body: "Lato", fallback: "Georgia, 'Times New Roman', serif" },
    layout: "editorial-single-column",
    headerStyle: "editorial-serif-header",
    sectionStyle: "bronze-editorial-rule",
    preview: { label: "Cream editorial leadership", composition: "Single column" },
  },
  {
    id: "leadership-profile",
    name: "Leadership Profile",
    collection: "corporate-executive",
    description: "A two-column profile placing leadership strengths beside a detailed career narrative.",
    targetRoles: ["Director", "Vice president", "People leadership", "Operations"],
    atsClassification: "structured",
    colors: { primary: "#1B365D", accent: "#718096", background: "#FFFFFF", surface: "#EEF1F5", text: "#243247", muted: "#657184", divider: "#D9E0E8" },
    typography: { heading: "Inter", body: "Montserrat", fallback: "Arial, Helvetica, sans-serif" },
    layout: "sidebar-35-main-65",
    headerStyle: "leadership-summary-header",
    sectionStyle: "cool-grey-heading",
    preview: { label: "Leadership profile columns", composition: "35% sidebar / 65% main" },
  },
  {
    id: "creative-canvas",
    name: "Creative Canvas",
    collection: "creative-modern",
    description: "An asymmetric composition with expressive coral accents and a prominent name treatment.",
    targetRoles: ["Graphic design", "Art direction", "Brand", "Creative strategy"],
    atsClassification: "visual-first",
    colors: { primary: "#292929", accent: "#F16D5B", background: "#FFFFFF", surface: "#FFF1EE", text: "#292929", muted: "#6F6A69", divider: "#F0C9C2" },
    typography: { heading: "Poppins", body: "Inter", fallback: "Arial, Helvetica, sans-serif" },
    layout: "asymmetric-sidebar-main",
    headerStyle: "oversized-coral-identity",
    sectionStyle: "coral-accent-heading",
    preview: { label: "Asymmetric coral canvas", composition: "Unequal two-column" },
  },
  {
    id: "editorial",
    name: "Editorial",
    collection: "creative-modern",
    description: "A magazine-inspired grid combining warm paper tones, serif headlines, and rust accents.",
    targetRoles: ["Writing", "Publishing", "Art direction", "Communications"],
    atsClassification: "visual-first",
    colors: { primary: "#262626", accent: "#A65D43", background: "#F2EDE3", surface: "#EAE2D5", text: "#262626", muted: "#716B63", divider: "#D8C8B6" },
    typography: { heading: "Playfair Display", body: "Inter", fallback: "Georgia, 'Times New Roman', serif" },
    layout: "editorial-grid",
    headerStyle: "magazine-masthead",
    sectionStyle: "rust-editorial-heading",
    preview: { label: "Warm editorial grid", composition: "Magazine-style grid" },
  },
  {
    id: "creative-pulse",
    name: "Creative Pulse",
    collection: "creative-modern",
    description: "A vivid violet two-column composition with a strong modular rhythm.",
    targetRoles: ["Digital design", "Content", "Product design", "Marketing"],
    atsClassification: "visual-first",
    colors: { primary: "#6547C5", accent: "#9A83E8", background: "#FFFFFF", surface: "#EDE7FF", text: "#2E2850", muted: "#70698A", divider: "#D9D0F5" },
    typography: { heading: "Poppins", body: "Roboto", fallback: "Arial, Helvetica, sans-serif" },
    layout: "creative-two-column",
    headerStyle: "violet-block-header",
    sectionStyle: "lavender-modular-heading",
    preview: { label: "Violet modular columns", composition: "Creative two-column" },
  },
  {
    id: "portfolio-first",
    name: "Portfolio First",
    collection: "creative-modern",
    description: "A project-led layout that brings portfolio links and selected work forward.",
    targetRoles: ["Portfolio careers", "Web design", "Photography", "Creative technology"],
    atsClassification: "visual-first",
    colors: { primary: "#1D1D1D", accent: "#F28C28", background: "#FFFFFF", surface: "#F5F2ED", text: "#1D1D1D", muted: "#706C66", divider: "#DED8D0" },
    typography: { heading: "Montserrat", body: "Inter", fallback: "Arial, Helvetica, sans-serif" },
    layout: "project-led-single-column",
    headerStyle: "portfolio-link-prominent",
    sectionStyle: "orange-project-index",
    preview: { label: "Project-led portfolio", composition: "Portfolio-first hierarchy" },
  },
  {
    id: "soft-modern",
    name: "Soft Modern",
    collection: "creative-modern",
    description: "A softer two-column style using sage, warm white, and rounded section groupings.",
    targetRoles: ["People operations", "Education", "Wellness", "Design"],
    atsClassification: "visual-first",
    colors: { primary: "#294936", accent: "#A8BFA8", background: "#FFFEFA", surface: "#EEF3EC", text: "#294936", muted: "#68766A", divider: "#D7E1D5" },
    typography: { heading: "Lato", body: "Poppins", fallback: "Arial, Helvetica, sans-serif" },
    layout: "soft-two-column",
    headerStyle: "sage-soft-header",
    sectionStyle: "rounded-sage-heading",
    preview: { label: "Sage soft columns", composition: "Balanced two-column" },
  },
  {
    id: "fresh-start",
    name: "Fresh Start",
    collection: "student-technical",
    description: "An education- and project-first single-column layout for students and new graduates.",
    targetRoles: ["Students", "Internships", "Graduate roles", "Entry-level"],
    atsClassification: "ats-first",
    colors: { primary: "#2F6FED", accent: "#6D96F2", background: "#FFFFFF", surface: "#EDF3FF", text: "#263653", muted: "#687B9B", divider: "#D8E4FC" },
    typography: { heading: "Inter", body: "Inter", fallback: "Arial, Helvetica, sans-serif" },
    layout: "education-projects-single-column",
    headerStyle: "fresh-blue-identity",
    sectionStyle: "standard-blue-heading",
    preview: { label: "Education and projects first", composition: "Single column" },
  },
  {
    id: "graduate-launch",
    name: "Graduate Launch",
    collection: "student-technical",
    description: "A mint-accented two-column format for academic projects, internships, and skills.",
    targetRoles: ["Graduate roles", "Internships", "Research", "Early career"],
    atsClassification: "structured",
    colors: { primary: "#16866A", accent: "#52A98E", background: "#FFFFFF", surface: "#E6F5EF", text: "#233B34", muted: "#65786F", divider: "#CFE7DC" },
    typography: { heading: "Lato", body: "Inter", fallback: "Arial, Helvetica, sans-serif" },
    layout: "sidebar-30-academic-main-70",
    headerStyle: "graduate-mint-panel",
    sectionStyle: "mint-academic-heading",
    preview: { label: "Academic two-column", composition: "30% sidebar / 70% main" },
  },
  {
    id: "tech-stack",
    name: "Tech Stack",
    collection: "student-technical",
    description: "A technical two-column resume with visible repository and portfolio links.",
    targetRoles: ["Software engineering", "IT", "DevOps", "Technical support"],
    atsClassification: "structured",
    colors: { primary: "#152238", accent: "#38B27A", background: "#FFFFFF", surface: "#EDF4F1", text: "#223047", muted: "#667588", divider: "#D4E1DC" },
    typography: { heading: "Roboto", body: "Inter", fallback: "Arial, Helvetica, sans-serif" },
    layout: "technical-sidebar-main",
    headerStyle: "developer-links-header",
    sectionStyle: "green-technical-heading",
    preview: { label: "Technical links and skills", composition: "Technical two-column" },
  },
  {
    id: "datacraft",
    name: "DataCraft",
    collection: "student-technical",
    description: "A technical single-column hierarchy emphasizing projects, methods, and tools.",
    targetRoles: ["Data science", "Analytics", "Machine learning", "Research"],
    atsClassification: "structured",
    colors: { primary: "#3949AB", accent: "#43BCCD", background: "#FFFFFF", surface: "#EFF2FC", text: "#28304F", muted: "#687292", divider: "#D8DDF1" },
    typography: { heading: "Source Sans 3", body: "Roboto", fallback: "Arial, Helvetica, sans-serif" },
    layout: "data-projects-single-column",
    headerStyle: "indigo-cyan-header",
    sectionStyle: "tools-hierarchy-heading",
    preview: { label: "Data and tools hierarchy", composition: "Technical single column" },
  },
  {
    id: "engineer-pro",
    name: "Engineer Pro",
    collection: "student-technical",
    description: "An engineering-focused two-column resume for projects, credentials, and technical experience.",
    targetRoles: ["Engineering", "Manufacturing", "Hardware", "Technical project management"],
    atsClassification: "structured",
    colors: { primary: "#1B3048", accent: "#E58A36", background: "#FFFFFF", surface: "#F3F1ED", text: "#243244", muted: "#677381", divider: "#DDD9D1" },
    typography: { heading: "Roboto", body: "Montserrat", fallback: "Arial, Helvetica, sans-serif" },
    layout: "engineering-sidebar-main",
    headerStyle: "orange-engineer-band",
    sectionStyle: "orange-numbered-heading",
    preview: { label: "Engineering credentials split", composition: "Technical two-column" },
  },
] as const satisfies readonly TemplateSeed[];

export const RESUME_TEMPLATE_REGISTRY: readonly ResumeTemplateDefinition[] =
  templateSeeds.map((template) => ({
    ...template,
    page: {
      size: "A4",
      marginsMm: {
        top: 16,
        right: 16,
        bottom: 16,
        left: 16,
      },
    },
    supportedOptionalSections: allSections,
  }));

export type ResumeTemplateId = (typeof templateSeeds)[number]["id"];

export const RESUME_TEMPLATE_IDS = RESUME_TEMPLATE_REGISTRY.map(
  (template) => template.id
) as readonly ResumeTemplateId[];

const registryById = new Map(
  RESUME_TEMPLATE_REGISTRY.map((template) => [template.id, template])
);

export const LEGACY_RESUME_TEMPLATE_ALIASES = {
  "modern-professional": "executive-edge",
  "minimal-ats": "pure-ats",
  "classic-professional": "classic-standard",
  "student-fresher": "fresh-start",
  "technical-resume": "tech-stack",
} as const satisfies Record<string, ResumeTemplateId>;

export type LegacyResumeTemplateId =
  keyof typeof LEGACY_RESUME_TEMPLATE_ALIASES;

const legacyTemplateNames: Record<LegacyResumeTemplateId, string> = {
  "modern-professional": "Modern Professional",
  "minimal-ats": "Minimal ATS",
  "classic-professional": "Classic Professional",
  "student-fresher": "Student / Fresher",
  "technical-resume": "Technical Resume",
};

export const LEGACY_RESUME_TEMPLATE_OPTIONS = Object.entries(
  LEGACY_RESUME_TEMPLATE_ALIASES
).map(([id, canonicalId]) => ({
  id: id as LegacyResumeTemplateId,
  name: legacyTemplateNames[id as LegacyResumeTemplateId],
  description:
    registryById.get(canonicalId)?.description ??
    "Existing saved template. Select a new template in the template gallery.",
}));

export const PERSISTED_RESUME_TEMPLATE_IDS = [
  ...RESUME_TEMPLATE_IDS,
  ...Object.keys(LEGACY_RESUME_TEMPLATE_ALIASES),
] as const;

export function isResumeTemplateId(id: string): id is ResumeTemplateId {
  return registryById.has(id);
}

export function isPersistedResumeTemplateId(
  id: string
): id is ResumeTemplateId | LegacyResumeTemplateId {
  return (
    isResumeTemplateId(id) ||
    Object.prototype.hasOwnProperty.call(LEGACY_RESUME_TEMPLATE_ALIASES, id)
  );
}

export function getResumeTemplate(
  id: string
): ResumeTemplateDefinition | undefined {
  const canonicalId =
    LEGACY_RESUME_TEMPLATE_ALIASES[
      id as keyof typeof LEGACY_RESUME_TEMPLATE_ALIASES
    ] || id;
  return registryById.get(canonicalId);
}

export function getResumeTemplatesByCollection(
  collection: TemplateCollection
): readonly ResumeTemplateDefinition[] {
  return RESUME_TEMPLATE_REGISTRY.filter(
    (template) => template.collection === collection
  );
}

export function getResumeTemplatesByAtsClassification(
  classification: AtsClassification
): readonly ResumeTemplateDefinition[] {
  return RESUME_TEMPLATE_REGISTRY.filter(
    (template) => template.atsClassification === classification
  );
}

export function getCanonicalResumeTemplateId(id: string): ResumeTemplateId | undefined {
  return getResumeTemplate(id)?.id as ResumeTemplateId | undefined;
}
