export const RESUME_DESIGN_TOKENS = {
  page: {
    widthMm: 210,
    heightMm: 297,
    defaultMarginsMm: {
      top: 16,
      right: 16,
      bottom: 16,
      left: 16,
    },
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 18,
    xl: 24,
    section: 20,
  },
  typography: {
    name: {
      minPt: 22,
      maxPt: 36,
    },
    heading: {
      minPt: 10,
      maxPt: 15,
    },
    body: {
      minPt: 9,
      maxPt: 11,
    },
    fallbacks: {
      sans: "Arial, Helvetica, sans-serif",
      serif: "Georgia, 'Times New Roman', serif",
      mono: "'Courier New', monospace",
    },
  },
  collections: {
    "modern-professional": {
      label: "Modern Professional",
      description: "Polished layouts with contemporary visual hierarchy.",
    },
    "minimal-ats": {
      label: "Minimal & ATS-Friendly",
      description: "Text-forward designs with conventional reading order.",
    },
    "corporate-executive": {
      label: "Corporate & Executive",
      description: "Structured layouts for leadership and business roles.",
    },
    "creative-modern": {
      label: "Creative & Modern",
      description: "Expressive layouts for portfolios and creative work.",
    },
    "student-technical": {
      label: "Student & Technical",
      description: "Education, projects, and technical skills receive focus.",
    },
  },
} as const;
