export const TEMPLATE_COLLECTIONS = [
  "modern-professional",
  "minimal-ats",
  "corporate-executive",
  "creative-modern",
  "student-technical",
] as const;

export type TemplateCollection = (typeof TEMPLATE_COLLECTIONS)[number];
export type AtsClassification =
  | "ats-first"
  | "structured"
  | "visual-first";

export type ResumeSectionId =
  | "personalDetails"
  | "professionalSummary"
  | "skills"
  | "education"
  | "experience"
  | "projects"
  | "certifications"
  | "achievements"
  | "languages"
  | "customSections";

export interface ResumeTemplateDefinition {
  id: string;
  name: string;
  collection: TemplateCollection;
  description: string;
  targetRoles: readonly string[];
  atsClassification: AtsClassification;
  colors: {
    primary: string;
    accent: string;
    background: string;
    surface: string;
    text: string;
    muted: string;
    divider: string;
  };
  typography: {
    heading: string;
    body: string;
    fallback: string;
  };
  layout: string;
  headerStyle: string;
  sectionStyle: string;
  page: {
    size: "A4";
    marginsMm: {
      top: number;
      right: number;
      bottom: number;
      left: number;
    };
  };
  supportedOptionalSections: readonly ResumeSectionId[];
  preview: {
    label: string;
    composition: string;
  };
}
