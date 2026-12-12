export type OfficialSourceCategoryId =
  | "jobs"
  | "internships"
  | "apprenticeships"
  | "scholarships"
  | "competitions"
  | "learning-certifications";

export interface OfficialSourceLink {
  id: string;
  name: string;
  url: string;
  note?: string;
}

export interface OfficialSourceCategory {
  id: OfficialSourceCategoryId;
  label: string;
  description: string;
  accessMethod: "link_out";
  permissionStatus: "pending";
  subtypes?: string[];
  sources: OfficialSourceLink[];
}

/**
 * The six official India destinations approved in the Phase 5 roadmap.
 * Every entry is link-out only with automated-ingestion permission pending:
 * nothing here may be monitored, fetched, copied, or ingested.
 */
export const OFFICIAL_SOURCE_CATEGORIES: OfficialSourceCategory[] = [
  {
    id: "jobs",
    label: "Jobs",
    description: "Government and public job listings, including full-time and part-time roles.",
    accessMethod: "link_out",
    permissionStatus: "pending",
    subtypes: ["Full-time", "Part-time"],
    sources: [
      {
        id: "ncs",
        name: "National Career Service (NCS)",
        url: "https://www.ncs.gov.in/",
        note: "No approved third-party aggregation permission established.",
      },
    ],
  },
  {
    id: "internships",
    label: "Internships",
    description: "Internship opportunities published by the AICTE National Internship Portal.",
    accessMethod: "link_out",
    permissionStatus: "pending",
    sources: [
      {
        id: "aicte-internships",
        name: "AICTE National Internship Portal",
        url: "https://internship.aicte-india.org/internships",
        note: "Terms prohibit unauthorized automated collection of other users' data.",
      },
    ],
  },
  {
    id: "apprenticeships",
    label: "Apprenticeships",
    description: "Apprenticeship and training opportunities from Apprenticeship India.",
    accessMethod: "link_out",
    permissionStatus: "pending",
    sources: [
      {
        id: "apprenticeship-india",
        name: "Apprenticeship India",
        url: "https://www.apprenticeshipindia.gov.in/",
        note: "No approved third-party aggregation permission established.",
      },
    ],
  },
  {
    id: "scholarships",
    label: "Scholarships",
    description: "Scholarship schemes listed by the National Scholarship Portal.",
    accessMethod: "link_out",
    permissionStatus: "pending",
    sources: [
      {
        id: "nsp",
        name: "National Scholarship Portal",
        url: "https://scholarships.gov.in/All-Scholarships",
        note: "No approved third-party aggregation permission established.",
      },
    ],
  },
  {
    id: "competitions",
    label: "Competitions",
    description: "Public competitions and challenges hosted on MyGov.",
    accessMethod: "link_out",
    permissionStatus: "pending",
    sources: [
      {
        id: "mygov",
        name: "MyGov",
        url: "https://www.mygov.in/home/do/",
        note: "Prior written permission is required for automated or manual monitoring or copying.",
      },
    ],
  },
  {
    id: "learning-certifications",
    label: "Learning & Certifications",
    description: "Free learning and certification pathways from SWAYAM and NPTEL.",
    accessMethod: "link_out",
    permissionStatus: "pending",
    sources: [
      {
        id: "swayam",
        name: "SWAYAM",
        url: "https://swayam.gov.in/",
        note: "Prohibits scraping and bulk downloads.",
      },
      {
        id: "nptel",
        name: "NPTEL",
        url: "https://nptel.ac.in/",
        note: "Learning is free; the optional certification examination has a fee.",
      },
    ],
  },
];
