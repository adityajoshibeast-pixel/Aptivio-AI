import type { ResumeTemplateId } from "../registry";

export type NorthstarLayoutKind = "single-col" | "two-col" | "sidebar-masthead";
export type NorthstarSkillsStyle = "chips" | "inline" | "list";
export type NorthstarPhotoPlacement =
  | "rail-top"
  | "header-left"
  | "header-right"
  | "header-center";
export type NorthstarPhotoShape = "circle" | "rounded";

export interface NorthstarPhotoConfig {
  placement: NorthstarPhotoPlacement;
  shape: NorthstarPhotoShape;
  sizeMm: number;
}

export interface NorthstarTheme {
  id: ResumeTemplateId;
  northstarClass: string;
  northstarLabel: string;
  layout: NorthstarLayoutKind;
  skillsStyle: NorthstarSkillsStyle;
  timeline?: boolean;
  accent: string;
  soft: string;
  paper: string;
  ink: string;
  muted: string;
  line: string;
  darkSidebar?: boolean;
  fontFamily: "sans" | "serif";
  borderAccent?: "top" | "left" | "right" | "bottom" | "none";
  headerBg?: string;
  headerText?: string;
  pillHeading?: boolean;
  splitHeader?: boolean;
  centeredHeader?: boolean;
  doubleHeaderBorder?: boolean;
}

export const NORTHSTAR_THEME_MAP: Record<ResumeTemplateId, NorthstarTheme> = {
  // Modern Professional (5)
  "executive-edge": {
    id: "executive-edge",
    northstarClass: "template-08",
    northstarLabel: "Executive Grid",
    layout: "two-col",
    skillsStyle: "chips",
    splitHeader: true,
    accent: "#28485a",
    soft: "#eef3f5",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#d9dee4",
    fontFamily: "sans",
    borderAccent: "none",
  },
  "modern-horizon": {
    id: "modern-horizon",
    northstarClass: "template-02",
    northstarLabel: "Modern Minimal",
    layout: "two-col",
    skillsStyle: "chips",
    accent: "#1c5960",
    soft: "#f0f6f5",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#d9dee4",
    fontFamily: "sans",
    borderAccent: "none",
  },
  prestige: {
    id: "prestige",
    northstarClass: "template-13",
    northstarLabel: "Executive Prestige",
    layout: "single-col",
    skillsStyle: "inline",
    accent: "#9b6b2f",
    soft: "#fbf5ed",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#e6dccd",
    fontFamily: "serif",
    borderAccent: "none",
  },
  "blue-matrix": {
    id: "blue-matrix",
    northstarClass: "template-09",
    northstarLabel: "Modern Two Column",
    layout: "sidebar-masthead",
    skillsStyle: "list",
    accent: "#5d4b86",
    soft: "#f4f1f9",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#d9dee4",
    darkSidebar: true,
    headerBg: "#332a4b",
    headerText: "#ffffff",
    fontFamily: "sans",
    borderAccent: "none",
  },
  elevate: {
    id: "elevate",
    northstarClass: "template-12",
    northstarLabel: "Refined Corporate",
    layout: "two-col",
    skillsStyle: "chips",
    timeline: true,
    accent: "#395c55",
    soft: "#eff5f2",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#d5e0dc",
    fontFamily: "sans",
    borderAccent: "right",
  },

  // Minimal ATS (5 — strictly single-column ATS-friendly reading order)
  "pure-ats": {
    id: "pure-ats",
    northstarClass: "template-01",
    northstarLabel: "Classic Professional",
    layout: "single-col",
    skillsStyle: "inline",
    accent: "#315f7d",
    soft: "#f4f6f8",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#d9dee4",
    fontFamily: "sans",
    borderAccent: "none",
  },
  clearline: {
    id: "clearline",
    northstarClass: "template-05",
    northstarLabel: "Structured Professional",
    layout: "single-col",
    skillsStyle: "inline",
    splitHeader: true,
    accent: "#7a3e4d",
    soft: "#faf4f6",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#d9dee4",
    fontFamily: "sans",
    borderAccent: "none",
  },
  "classic-standard": {
    id: "classic-standard",
    northstarClass: "template-06",
    northstarLabel: "Elegant Monochrome",
    layout: "single-col",
    skillsStyle: "inline",
    centeredHeader: true,
    accent: "#202a33",
    soft: "#f2f2f0",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#5f6870",
    line: "#202a33",
    fontFamily: "sans",
    borderAccent: "none",
  },
  "mono-focus": {
    id: "mono-focus",
    northstarClass: "template-03",
    northstarLabel: "Clean Corporate",
    layout: "single-col",
    skillsStyle: "chips",
    accent: "#40556a",
    soft: "#f3f5f7",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#d9dee4",
    fontFamily: "sans",
    borderAccent: "top",
  },
  essential: {
    id: "essential",
    northstarClass: "template-10",
    northstarLabel: "Professional Navy",
    layout: "single-col",
    skillsStyle: "inline",
    accent: "#243d72",
    soft: "#eef2fb",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#d4dced",
    fontFamily: "sans",
    borderAccent: "none",
  },

  // Corporate Executive (5)
  "the-executive": {
    id: "the-executive",
    northstarClass: "template-11",
    northstarLabel: "Contemporary Business",
    layout: "two-col",
    skillsStyle: "list",
    accent: "#997020",
    soft: "#faf6ed",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#e6dcc5",
    fontFamily: "sans",
    borderAccent: "top",
  },
  "corporate-authority": {
    id: "corporate-authority",
    northstarClass: "template-07",
    northstarLabel: "Corporate Blue",
    layout: "two-col",
    skillsStyle: "chips",
    accent: "#176b9f",
    soft: "#edf5fa",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#cfe0ec",
    fontFamily: "sans",
    borderAccent: "left",
    headerBg: "#edf5fa",
  },
  "strategic-consultant": {
    id: "strategic-consultant",
    northstarClass: "template-16",
    northstarLabel: "Leadership Profile",
    layout: "two-col",
    skillsStyle: "chips",
    accent: "#68485f",
    soft: "#f7f1f6",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#e0d2dc",
    fontFamily: "sans",
    borderAccent: "none",
    headerBg: "#68485f",
    headerText: "#ffffff",
  },
  legacy: {
    id: "legacy",
    northstarClass: "template-15",
    northstarLabel: "Premium Serif",
    layout: "single-col",
    skillsStyle: "inline",
    accent: "#3e596e",
    soft: "#eff4f7",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#d4dce2",
    fontFamily: "serif",
    borderAccent: "bottom",
  },
  "leadership-profile": {
    id: "leadership-profile",
    northstarClass: "template-14",
    northstarLabel: "Editorial Elegance",
    layout: "single-col",
    skillsStyle: "inline",
    centeredHeader: true,
    accent: "#9c4e58",
    soft: "#fbf2f3",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#e6d4d6",
    fontFamily: "serif",
    borderAccent: "none",
  },

  // Creative Modern (5)
  "creative-canvas": {
    id: "creative-canvas",
    northstarClass: "template-17",
    northstarLabel: "Creative Portfolio",
    layout: "two-col",
    skillsStyle: "chips",
    accent: "#e35c3c",
    soft: "#fff1ed",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#f0d6cf",
    fontFamily: "sans",
    borderAccent: "left",
    pillHeading: true,
  },
  editorial: {
    id: "editorial",
    northstarClass: "template-20",
    northstarLabel: "Contemporary Portfolio",
    layout: "two-col",
    skillsStyle: "list",
    accent: "#1c6678",
    soft: "#eef8fa",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#cee1e6",
    fontFamily: "sans",
    borderAccent: "none",
  },
  "creative-pulse": {
    id: "creative-pulse",
    northstarClass: "template-19",
    northstarLabel: "Visual Creative",
    layout: "two-col",
    skillsStyle: "chips",
    accent: "#5940a0",
    soft: "#f3f0fb",
    paper: "#fffdf9",
    ink: "#18212b",
    muted: "#66717d",
    line: "#dcd6ed",
    fontFamily: "sans",
    borderAccent: "none",
  },
  "portfolio-first": {
    id: "portfolio-first",
    northstarClass: "template-18",
    northstarLabel: "Modern Designer",
    layout: "two-col",
    skillsStyle: "chips",
    accent: "#0e7771",
    soft: "#eef8f6",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#cde2df",
    fontFamily: "sans",
    borderAccent: "none",
  },
  "soft-modern": {
    id: "soft-modern",
    northstarClass: "template-24",
    northstarLabel: "First Job",
    layout: "sidebar-masthead",
    skillsStyle: "list",
    accent: "#27758a",
    soft: "#eef7f9",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#cfe0e5",
    headerBg: "#edf6f7",
    headerText: "#18212b",
    fontFamily: "sans",
    borderAccent: "none",
  },

  // Student & Technical (5)
  "fresh-start": {
    id: "fresh-start",
    northstarClass: "template-21",
    northstarLabel: "Student Starter",
    layout: "single-col",
    skillsStyle: "chips",
    centeredHeader: true,
    accent: "#2e7b66",
    soft: "#eff8f4",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#cfe2db",
    fontFamily: "sans",
    borderAccent: "none",
  },
  "graduate-launch": {
    id: "graduate-launch",
    northstarClass: "template-22",
    northstarLabel: "Graduate Professional",
    layout: "two-col",
    skillsStyle: "chips",
    splitHeader: true,
    accent: "#486b9b",
    soft: "#f0f4fa",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#d1dceb",
    fontFamily: "sans",
    borderAccent: "top",
  },
  "tech-stack": {
    id: "tech-stack",
    northstarClass: "template-23",
    northstarLabel: "Internship Ready",
    layout: "two-col",
    skillsStyle: "chips",
    timeline: true,
    accent: "#bb6b39",
    soft: "#fff5ee",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#ead6c8",
    fontFamily: "sans",
    borderAccent: "none",
  },
  datacraft: {
    id: "datacraft",
    northstarClass: "template-04",
    northstarLabel: "Academic Standard",
    layout: "two-col",
    skillsStyle: "list",
    accent: "#6a5a45",
    soft: "#f6f3ee",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#dfd7cc",
    fontFamily: "serif",
    borderAccent: "none",
  },
  "engineer-pro": {
    id: "engineer-pro",
    northstarClass: "template-25",
    northstarLabel: "Academic Achiever",
    layout: "single-col",
    skillsStyle: "inline",
    doubleHeaderBorder: true,
    accent: "#8b4d68",
    soft: "#faf0f5",
    paper: "#ffffff",
    ink: "#18212b",
    muted: "#66717d",
    line: "#e2cfd7",
    fontFamily: "serif",
    borderAccent: "none",
  },
};

export function getNorthstarPhotoConfig(
  theme: NorthstarTheme
): NorthstarPhotoConfig {
  if (theme.layout === "sidebar-masthead") {
    return {
      placement: "rail-top",
      shape: theme.darkSidebar ? "rounded" : "circle",
      sizeMm: 22,
    };
  }
  if (theme.centeredHeader) {
    return { placement: "header-center", shape: "circle", sizeMm: 20 };
  }
  if (
    theme.northstarClass === "template-18" ||
    theme.northstarClass === "template-19" ||
    theme.northstarClass === "template-02" ||
    theme.northstarClass === "template-07" ||
    theme.northstarClass === "template-22" ||
    theme.northstarClass === "template-23" ||
    theme.northstarClass === "template-04"
  ) {
    return {
      placement: "header-left",
      shape:
        theme.northstarClass === "template-18" ||
        theme.northstarClass === "template-19" ||
        theme.northstarClass === "template-02"
          ? "circle"
          : "rounded",
      sizeMm: theme.northstarClass === "template-18" ? 18 : 19,
    };
  }
  return {
    placement: "header-right",
    shape:
      theme.northstarClass === "template-17" ||
      theme.northstarClass === "template-20"
        ? "circle"
        : "rounded",
    sizeMm: 18,
  };
}

export function getNorthstarTheme(id: ResumeTemplateId): NorthstarTheme {
  return NORTHSTAR_THEME_MAP[id] || NORTHSTAR_THEME_MAP["pure-ats"];
}
