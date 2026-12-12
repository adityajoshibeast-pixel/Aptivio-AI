import type { AgeRange, FaqItem, NavItem } from "@/types";

export const PRODUCT_NAME = "Aptivio AI";
export const PRODUCT_TAGLINE = "Discover. Develop. Advance.";

export const AGE_RANGES: { value: AgeRange; label: string; isUnderage?: boolean }[] = [
  { value: "13-17", label: "13–17 (Student / Minor)", isUnderage: true },
  { value: "18-24", label: "18–24" },
  { value: "25-34", label: "25–34" },
  { value: "35-44", label: "35–44" },
  { value: "45-54", label: "45–54" },
  { value: "55+", label: "55+" },
];

export const COUNTRIES: string[] = [
  "United States",
  "United Kingdom",
  "Canada",
  "Germany",
  "India",
  "Pakistan",
  "Australia",
  "Singapore",
  "United Arab Emirates",
  "Netherlands",
  "France",
  "Other",
];

export const DASHBOARD_NAV_ITEMS: NavItem[] = [
  { id: "overview", label: "Overview", href: "/dashboard" },
  { id: "profile", label: "My Profile", href: "/profile" },
  { id: "skills", label: "My Skills", href: "/skills" },
  { id: "resumes", label: "Resume Studio", href: "/dashboard/resumes" },
  { id: "cover-letters", label: "Cover Letter Studio", href: "/dashboard/cover-letters" },
  { id: "interview-prep", label: "Interview Preparation", href: "/dashboard/interview-prep" },
  { id: "applications", label: "Application Tracker", href: "/dashboard/applications" },
  { id: "notifications", label: "Notifications", href: "/dashboard/notifications" },
  {
    id: "opportunities",
    label: "Discover Opportunities",
    href: "/dashboard/opportunities",
  },
  { id: "career-paths", label: "Career Paths", href: "/dashboard?tab=career-paths" },
  { id: "settings", label: "Settings", href: "/dashboard?tab=settings" },
];

export const LANDING_FAQS: FaqItem[] = [
  {
    question: "What is Aptivio AI?",
    answer:
      "Aptivio AI is an AI-assisted career platform. It brings opportunity discovery, career path planning, application preparation and progress tracking into one workspace for students, graduates, professionals and career switchers.",
  },
  {
    question: "Which opportunities are supported?",
    answer:
      "The platform is designed around jobs, internships, scholarships, apprenticeships, competitions, certifications, remote opportunities and skill development resources.",
  },
  {
    question: "Is the platform free?",
    answer:
      "Creating an account and exploring the core career tools is free to get started. No payment details are required to begin.",
  },
  {
    question: "How does AI matching work?",
    answer:
      "Recommendations are shaped by the profile details, skills and interests you add. The AI highlights relevant opportunities and next steps, while you remain in control of what to pursue.",
  },
  {
    question: "Can I track applications?",
    answer:
      "Yes. The application tracker keeps roles, statuses and deadlines organized so you can follow up deliberately instead of relying on memory.",
  },
  {
    question: "How do I prepare for interviews?",
    answer:
      "Interview Preparation generates role-specific practice questions and structured feedback so you can rehearse your answers before the real conversation. It is intended for practice and reflection only.",
  },
];
