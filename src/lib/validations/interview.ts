import { z } from "zod";

export const interviewTypeSchema = z.enum([
  "general",
  "hr",
  "technical",
  "behavioral",
  "situational",
  "role-specific",
]);
export const interviewDifficultySchema = z.enum([
  "beginner",
  "intermediate",
  "advanced",
]);
export const interviewStatusSchema = z.enum(["draft", "in_progress", "completed"]);

export const interviewSessionConfigSchema = z.object({
  jobTitle: z.string().trim().min(1, "Job title is required.").max(160),
  companyName: z.string().trim().max(160).optional().default(""),
  jobDescription: z.string().trim().max(10000).optional().default(""),
  additionalInstructions: z.string().trim().max(1500).optional().default(""),
  interviewType: interviewTypeSchema.default("general"),
  difficulty: interviewDifficultySchema.default("intermediate"),
  questionCount: z.number().int().refine((value) => [5, 10, 15].includes(value), "Choose 5, 10, or 15 questions."),
  resumeId: z.string().uuid().nullable().optional(),
});

export const updateInterviewSessionSchema = z.object({
  jobTitle: z.string().trim().min(1).max(160).optional(),
  companyName: z.string().trim().max(160).nullable().optional(),
  jobDescription: z.string().trim().max(10000).nullable().optional(),
  additionalInstructions: z.string().trim().max(1500).nullable().optional(),
  interviewType: interviewTypeSchema.optional(),
  difficulty: interviewDifficultySchema.optional(),
  questionCount: z.number().int().refine((value) => [5, 10, 15].includes(value)).optional(),
  resumeId: z.string().uuid().nullable().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "Provide at least one field to update.");

export const generatedQuestionsSchema = z.object({
  questions: z.array(z.object({
    questionText: z.string().trim().min(8).max(1200),
    questionType: interviewTypeSchema,
    evaluationCriteria: z.array(z.string().trim().min(1).max(240)).min(1).max(6),
  })).min(1).max(15),
});

const scoreSchema = z.number().min(0).max(10);

export const interviewEvaluationSchema = z.object({
  relevance: scoreSchema,
  clarity: scoreSchema,
  technicalAccuracy: scoreSchema.nullable(),
  communication: scoreSchema,
  overallScore: scoreSchema,
  strengths: z.array(z.string().trim().min(1).max(500)).max(5),
  areasForImprovement: z.array(z.string().trim().min(1).max(500)).max(5),
  suggestedAnswer: z.string().trim().min(1).max(4000),
});

export class InterviewEvaluationResponseError extends Error {
  readonly kind: "malformed_json" | "invalid_schema";
  readonly issues: Array<{
    code: string;
    path: Array<PropertyKey>;
    message: string;
    maximumLength: number | null;
    expectedType: string | null;
    receivedType: string | null;
  }>;

  constructor(
    kind: "malformed_json" | "invalid_schema",
    issues: Array<{
      code: string;
      path: Array<PropertyKey>;
      message: string;
      maximumLength: number | null;
      expectedType: string | null;
      receivedType: string | null;
    }> = []
  ) {
    super(kind === "malformed_json"
      ? "The AI provider returned malformed interview evaluation JSON."
      : "The AI provider returned an invalid interview evaluation.");
    this.name = "InterviewEvaluationResponseError";
    this.kind = kind;
    this.issues = issues;
  }
}

export function safeIssueReceivedType(issue: { code: string; message: string }): string | null {
  if (issue.code !== "invalid_type") return null;
  return /\breceived (undefined|null|boolean|number|bigint|string|symbol|function|object|array)$/
    .exec(issue.message)?.[1] ?? null;
}

export function parseInterviewEvaluationResponse(content: string): z.infer<typeof interviewEvaluationSchema> {
  const trimmed = content.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  let response: unknown;
  try {
    response = JSON.parse(fenced ? fenced[1] : trimmed);
  } catch {
    throw new InterviewEvaluationResponseError("malformed_json");
  }

  const parsed = interviewEvaluationSchema.safeParse(response);
  if (!parsed.success) {
    throw new InterviewEvaluationResponseError(
      "invalid_schema",
      parsed.error.issues.map((issue) => ({
        code: issue.code,
        path: issue.path,
        message: issue.message,
        maximumLength: "maximum" in issue && typeof issue.maximum === "number"
          ? issue.maximum
          : null,
        expectedType: "expected" in issue && typeof issue.expected === "string"
          ? issue.expected
          : null,
        receivedType: safeIssueReceivedType(issue),
      }))
    );
  }
  return parsed.data;
}

export const interviewReportContentSchema = z.object({
  strongestAnswers: z.array(z.object({
    questionOrder: z.number().int().min(1).max(15),
    summary: z.string().trim().min(1).max(500),
  })).max(5),
  areasForImprovement: z.array(z.string().trim().min(1).max(500)).max(8),
  communicationFeedback: z.string().trim().min(1).max(1500),
  roleSpecificFeedback: z.string().trim().min(1).max(1500),
  recommendedTopics: z.array(z.string().trim().min(1).max(300)).max(8),
  improvementPlan: z.array(z.string().trim().min(1).max(500)).min(1).max(8),
  questionSummaries: z.array(z.object({
    questionOrder: z.number().int().min(1).max(15),
    score: scoreSchema,
    summary: z.string().trim().min(1).max(500),
  })).min(1).max(15),
});

export const submitInterviewAnswerSchema = z.object({
  questionId: z.string().uuid(),
  answerText: z.string().trim().min(1, "Submit an answer before requesting evaluation.").max(4000),
});

export const updateInterviewAnswerSchema = z.object({
  answerText: z.string().max(4000),
}).strict();

export const evaluateInterviewAnswerSchema = z.object({
  questionId: z.string().uuid(),
});
