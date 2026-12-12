export type AgeRange =
  | "13-17"
  | "18-24"
  | "25-34"
  | "35-44"
  | "45-54"
  | "55+";

export interface UserProfile {
  fullName: string;
  email: string;
  country: string;
  city: string;
  ageRange: AgeRange;
  phoneNumber?: string;
  headline?: string;
  careerStage?: string;
  isDemo: boolean;
}

export type DashboardSectionId =
  | "overview"
  | "profile"
  | "skills"
  | "resumes"
  | "cover-letters"
  | "interview-prep"
  | "applications"
  | "notifications"
  | "opportunities"
  | "career-paths"
  | "settings";

export interface NavItem {
  id: DashboardSectionId;
  label: string;
  href: string;
  comingSoon?: boolean;
}

export interface ActivityItem {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  category: "profile" | "onboarding" | "system";
  isDemo: boolean;
}

export interface NextStepItem {
  id: string;
  title: string;
  description: string;
  status: "ready" | "completed" | "coming-soon";
  actionLabel: string;
  href?: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface DbUserProfile {
  firebase_uid: string;
  full_name: string;
  email: string;
  country: string;
  city: string;
  phone: string | null;
  age_range: AgeRange | null;
  headline: string | null;
  avatar_path?: string | null;
  personal_website: string | null;
  linkedin_url: string | null;
  github_url: string | null;
  education: ProfileEducation[];
  work_experience: ProfileExperience[];
  projects: ProfileProject[];
  certifications: ProfileCertification[];
  achievements: ProfileAchievement[];
  languages: ProfileLanguage[];
  created_at: string;
  updated_at: string;
}

export interface ProfileEducation {
  id: string;
  institution: string;
  degree: string;
  field: string;
  startDate: string;
  endDate: string;
  description: string;
}

export interface ProfileExperience {
  id: string;
  company: string;
  position: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  description: string;
}

export interface ProfileProject {
  id: string;
  name: string;
  role: string;
  link: string;
  startDate: string;
  endDate: string;
  description: string;
}

export interface ProfileCertification {
  id: string;
  name: string;
  issuer: string;
  issueDate: string;
  credentialId: string;
  link: string;
}

export interface ProfileAchievement {
  id: string;
  title: string;
  date: string;
  description: string;
}

export interface ProfileLanguage {
  id: string;
  name: string;
  proficiency: "Native" | "Fluent" | "Professional" | "Conversational" | "Basic";
}

export interface ResumeSection {
  id: string;
  title: string;
  enabled: boolean;
  order: number;
  custom?: boolean;
  content?: string;
}

export interface ResumeData {
  personalDetails: {
    fullName: string;
    email: string;
    phone: string;
    location: string;
    headline: string;
    website: string;
    linkedin: string;
    github: string;
  };
  professionalSummary: string;
  education: ProfileEducation[];
  experience: ProfileExperience[];
  projects: ProfileProject[];
  certifications: ProfileCertification[];
  achievements: ProfileAchievement[];
  languages: ProfileLanguage[];
  skills: Array<{
    name: string;
    proficiency: string;
    years?: number | null;
  }>;
  sections: ResumeSection[];
  customSections: Array<{
    id: string;
    title: string;
    content: string;
  }>;
  includePhoto?: boolean;
}

export interface ResumeRecord {
  id: string;
  firebase_uid: string;
  title: string;
  template_id: string;
  resume_data: ResumeData;
  target_role: string | null;
  created_at: string;
  updated_at: string;
}

export type CoverLetterStatus = "draft" | "ready" | "submitted" | "archived";

export interface CoverLetterContent {
  greeting: string;
  paragraphs: string[];
  closing: string;
}

export interface CoverLetterRecord {
  id: string;
  firebase_uid: string;
  title: string;
  company_name: string | null;
  job_title: string | null;
  job_description: string | null;
  resume_id: string | null;
  tone: "Professional" | "Formal" | "Confident" | "Concise" | "Enthusiastic";
  content: CoverLetterContent;
  status: CoverLetterStatus;
  created_at: string;
  updated_at: string;
}

export type ApplicationStatus =
  | "saved"
  | "preparing"
  | "applied"
  | "assessment"
  | "interview"
  | "offer"
  | "rejected"
  | "withdrawn";

export type ApplicationWorkArrangement = "Remote" | "Hybrid" | "On-site" | "Not specified";
export type ApplicationEmploymentType = "Full-time" | "Part-time" | "Internship" | "Apprenticeship" | "Other";
export type ApplicationEventType =
  | "application_created"
  | "status_changed"
  | "interview_scheduled"
  | "assessment_received"
  | "follow_up_completed"
  | "note_added"
  | "offer_received"
  | "application_withdrawn";

export interface ApplicationRecord {
  id: string;
  user_id: string;
  company_name: string;
  role_title: string;
  company_website: string | null;
  opportunity_url: string | null;
  job_description: string | null;
  location: string | null;
  work_arrangement: ApplicationWorkArrangement | null;
  employment_type: ApplicationEmploymentType | null;
  salary_range: string | null;
  application_status: ApplicationStatus;
  application_deadline: string | null;
  applied_at: string | null;
  next_follow_up_at: string | null;
  linked_resume_id: string | null;
  linked_cover_letter_id: string | null;
  personal_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApplicationEventRecord {
  id: string;
  application_id: string;
  user_id: string;
  event_type: ApplicationEventType;
  description: string;
  previous_status: ApplicationStatus | null;
  new_status: ApplicationStatus | null;
  created_at: string;
}

export type NotificationCategory = "follow_up" | "deadline";

export interface NotificationPreferences {
  followUpRemindersEnabled: boolean;
  followUpReminderDays: number[];
  deadlineRemindersEnabled: boolean;
  deadlineReminderDays: number[];
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  application_id: string | null;
  category: NotificationCategory;
  title: string;
  body: string;
  source_date: string;
  reminder_days_before: number;
  read_at: string | null;
  resolved_at: string | null;
  created_at: string;
  application: {
    id: string;
    company_name: string;
    role_title: string;
  } | null;
}

export type InterviewType =
  | "general"
  | "hr"
  | "technical"
  | "behavioral"
  | "situational"
  | "role-specific";
export type InterviewDifficulty = "beginner" | "intermediate" | "advanced";
export type InterviewSessionStatus = "draft" | "in_progress" | "completed";

export interface InterviewEvaluation {
  relevance: number;
  clarity: number;
  technicalAccuracy: number | null;
  communication: number;
  overallScore: number;
  strengths: string[];
  areasForImprovement: string[];
  suggestedAnswer: string;
}

export interface InterviewFinalReport {
  overallPerformanceScore: number;
  strongestAnswers: Array<{ questionOrder: number; summary: string }>;
  areasForImprovement: string[];
  communicationFeedback: string;
  roleSpecificFeedback: string;
  recommendedTopics: string[];
  improvementPlan: string[];
  questionSummaries: Array<{
    questionOrder: number;
    score: number;
    summary: string;
  }>;
}

export interface InterviewSessionRecord {
  id: string;
  firebase_uid: string;
  job_title: string;
  company_name: string | null;
  job_description: string | null;
  additional_instructions: string | null;
  interview_type: InterviewType;
  difficulty: InterviewDifficulty;
  question_count: number;
  resume_id: string | null;
  status: InterviewSessionStatus;
  overall_score: number | null;
  final_report: InterviewFinalReport | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface InterviewQuestionRecord {
  id: string;
  session_id: string;
  question_text: string;
  question_type: InterviewType;
  question_order: number;
  evaluation_criteria: string[];
  created_at: string;
}

export interface InterviewAnswerRecord {
  id: string;
  question_id: string;
  session_id: string;
  answer_text: string;
  evaluation: InterviewEvaluation | null;
  score: number | null;
  answered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface InterviewSessionDetail extends InterviewSessionRecord {
  questions: Array<InterviewQuestionRecord & { answer: InterviewAnswerRecord | null }>;
}

export interface SkillCategory {
  id: string;
  name: string;
  slug: string;
}

export interface CatalogueSkill {
  id: string;
  name: string;
  normalized_name: string;
  category_id: string;
  description: string | null;
  category?: SkillCategory | null;
}

export interface UserSkillRecord {
  id: string;
  firebase_uid: string;
  skill_id: string | null;
  custom_skill_name: string | null;
  normalized_skill_name: string;
  proficiency_level: "Beginner" | "Intermediate" | "Advanced" | "Expert";
  skill_type: "Strength" | "Interested";
  years_of_experience: number | null;
  created_at: string;
  updated_at: string;
  display_name: string;
  category_name: string;
  is_custom: boolean;
}

export interface AiConversation {
  id: string;
  firebase_uid: string;
  title: string | null;
  created_at: string;
  updated_at: string;
}

export interface AiMessage {
  id: string;
  conversation_id: string;
  firebase_uid: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
  model_name: string | null;
  token_usage: Record<string, unknown> | null;
  status?: "completed" | "streaming" | "failed";
}
