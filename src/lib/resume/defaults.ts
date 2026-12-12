import type { ResumeData } from "@/types";
import { LEGACY_RESUME_TEMPLATE_OPTIONS } from "@/features/resume-studio/templates/registry";

export const RESUME_TEMPLATES = LEGACY_RESUME_TEMPLATE_OPTIONS;

export function createDefaultResumeData(): ResumeData {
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
    sections: [
      { id: "summary", title: "Professional Summary", enabled: true, order: 1 },
      { id: "experience", title: "Work Experience", enabled: true, order: 2 },
      { id: "education", title: "Education", enabled: true, order: 3 },
      { id: "skills", title: "Skills", enabled: true, order: 4 },
      { id: "projects", title: "Projects", enabled: true, order: 5 },
      { id: "certifications", title: "Certifications", enabled: true, order: 6 },
      { id: "achievements", title: "Achievements", enabled: true, order: 7 },
      { id: "languages", title: "Languages", enabled: true, order: 8 },
    ],
    customSections: [],
  };
}
