const databaseFieldNames: Record<string, string> = {
  companyName: "company_name",
  roleTitle: "role_title",
  companyWebsite: "company_website",
  opportunityUrl: "opportunity_url",
  jobDescription: "job_description",
  location: "location",
  workArrangement: "work_arrangement",
  employmentType: "employment_type",
  salaryRange: "salary_range",
  applicationStatus: "application_status",
  applicationDeadline: "application_deadline",
  appliedAt: "applied_at",
  nextFollowUpAt: "next_follow_up_at",
  linkedResumeId: "linked_resume_id",
  linkedCoverLetterId: "linked_cover_letter_id",
  personalNotes: "personal_notes",
};

export function toApplicationDatabaseFields(input: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(input)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => [databaseFieldNames[key], value]));
}
