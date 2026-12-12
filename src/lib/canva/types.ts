export type CanvaDatasetFieldType = "text" | "image" | "chart";

export interface CanvaDatasetFieldDefinition {
  type: CanvaDatasetFieldType | string;
}

export interface CanvaDatasetResponse {
  dataset: Record<string, CanvaDatasetFieldDefinition>;
}

export interface CanvaBrandTemplate {
  id: string;
  title: string;
  view_url?: string;
  create_url?: string;
  thumbnail?: {
    width?: number;
    height?: number;
    url?: string;
  };
  created_at?: number;
  updated_at?: number;
  design_types?: string[];
}

export interface CanvaBrandTemplateListResponse {
  items: CanvaBrandTemplate[];
  continuation?: string;
}

export interface CanvaDesign {
  id: string;
  title?: string;
  url?: string;
  thumbnail?: {
    width?: number;
    height?: number;
    url?: string;
  };
  urls?: {
    edit_url?: string;
    view_url?: string;
  };
  created_at?: number;
  updated_at?: number;
  page_count?: number;
}

export interface CanvaDesignListResponse {
  items: CanvaDesign[];
  continuation?: string;
}

export interface CanvaCreateDesignResponse {
  design: CanvaDesign;
}

export interface CanvaUserCapabilitiesResponse {
  capabilities: string[];
}

export interface CanvaTemplateValidationResult {
  brandTemplateId: string;
  templateId?: string;
  source?: "brand_template" | "design";
  valid: boolean;
  mappedFields: string[];
  missingTemplateFields: string[];
  mismatchedFieldTypes: Array<{
    field: string;
    expectedType: "text";
    actualType: string;
  }>;
  datasetFields: Array<{
    name: string;
    type: string;
  }>;
  fieldMap?: Record<string, string>;
  unmappedDatasetFields?: string[];
  emptyFields?: string[];
  coverage?: number;
  previewData?: Record<string, { type: "text"; text: string }>;
  warnings: string[];
}

export type CanvaAutofillFieldValue =
  | { type: "text"; text: string }
  | { type: "image"; asset_id: string };

export interface CanvaAutofillJob {
  id: string;
  status: "in_progress" | "success" | "failed";
  result?: {
    type: "create_design";
    design?: {
      id: string;
      title?: string;
      url?: string;
      thumbnail?: { url?: string; width?: number; height?: number };
      urls?: {
        edit_url?: string;
        view_url?: string;
      };
    };
  };
  error?: {
    code?: string;
    message?: string;
  };
}

export interface CanvaExportJob {
  id: string;
  status: "in_progress" | "success" | "failed";
  urls?: string[];
  error?: {
    code?: string;
    message?: string;
  };
}

export interface CanvaTokenSet {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // epoch ms
  scope?: string;
  tokenType?: string;
}

export interface CanvaConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  encryptionKey: string;
}

export interface CanvaConfigStatus {
  configured: boolean;
  missingEnvVars: string[];
}

export const CANVA_REQUIRED_ENV_VARS = [
  "CANVA_CLIENT_ID",
  "CANVA_CLIENT_SECRET",
  "CANVA_REDIRECT_URI",
  "CANVA_ENCRYPTION_KEY",
] as const;

export const CANVA_REQUIRED_SCOPES = [
  "profile:read",
  "brandtemplate:meta:read",
  "brandtemplate:content:read",
  "design:content:read",
  "design:content:write",
  "design:meta:read",
] as const;

export const CANVA_PROTOTYPE_FIELDS = [
  "FULL_NAME",
  "EMAIL",
  "PHONE",
  "LOCATION",
  "HEADLINE",
  "SUMMARY",
  "SKILLS",
  "EXPERIENCE",
  "EDUCATION",
  "PROJECTS",
] as const;

export type CanvaPrototypeFieldName = (typeof CANVA_PROTOTYPE_FIELDS)[number];

/**
 * Canonical Aptivio resume fields that can be mapped into a Canva Autofill dataset.
 * Template field names are matched to these keys through aliases in field-mapping.ts.
 */
export const CANVA_CANONICAL_FIELDS = [
  "FULL_NAME",
  "EMAIL",
  "PHONE",
  "LOCATION",
  "HEADLINE",
  "SUMMARY",
  "SKILLS",
  "EXPERIENCE",
  "EDUCATION",
  "PROJECTS",
  "CERTIFICATIONS",
  "ACHIEVEMENTS",
  "LANGUAGES",
  "WEBSITE",
  "LINKEDIN",
  "GITHUB",
] as const;

export type CanvaCanonicalFieldKey = (typeof CANVA_CANONICAL_FIELDS)[number];

export const CANVA_CANONICAL_FIELD_LABELS: Record<
  CanvaCanonicalFieldKey,
  string
> = {
  FULL_NAME: "Full name",
  EMAIL: "Email",
  PHONE: "Phone",
  LOCATION: "Location",
  HEADLINE: "Headline / job title",
  SUMMARY: "Professional summary",
  SKILLS: "Skills",
  EXPERIENCE: "Work experience",
  EDUCATION: "Education",
  PROJECTS: "Projects",
  CERTIFICATIONS: "Certifications",
  ACHIEVEMENTS: "Achievements / awards",
  LANGUAGES: "Languages",
  WEBSITE: "Website / portfolio",
  LINKEDIN: "LinkedIn",
  GITHUB: "GitHub",
};

export interface CanvaMappingResult {
  data: Record<string, { type: "text"; text: string }>;
  mappedFields: string[];
  missingTemplateFields: string[];
  mismatchedFieldTypes: Array<{
    field: string;
    expectedType: "text";
    actualType: string;
  }>;
  fieldMap: Record<string, string>;
  unmappedDatasetFields: string[];
  emptyFields: string[];
  coverage: number;
  warnings: string[];
}

export interface CanvaStoredConnection {
  firebaseUid: string;
  encryptedAccessToken: string;
  encryptedRefreshToken: string;
  expiresAt: number;
  scope?: string;
  tokenVersion: number;
  connectedAt: string;
  updatedAt: string;
}

export interface CanvaStoredDesign {
  id?: string;
  firebaseUid: string;
  resumeId: string;
  brandTemplateId: string;
  brandTemplateTitle?: string;
  jobId: string;
  status: "in_progress" | "success" | "failed";
  designId?: string;
  editUrl?: string;
  viewUrl?: string;
  exportId?: string;
  exportStatus?: "in_progress" | "success" | "failed";
  exportCompletedAt?: string;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CanvaStoredOAuthState {
  stateHash: string;
  firebaseUid: string;
  encryptedCodeVerifier: string;
  redirectUri: string;
  expiresAt: string;
  createdAt: string;
}
