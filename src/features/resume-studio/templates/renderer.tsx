import type { ResumeData } from "@/types";
import { getCanonicalResumeTemplateId } from "./registry";
import { NorthstarResumeRenderer } from "./northstar/renderer";

export function ResumeTemplateRenderer({
  data,
  templateId,
  avatarUrl,
}: {
  data: ResumeData;
  templateId: string;
  avatarUrl?: string | null;
}) {
  const canonicalId = getCanonicalResumeTemplateId(templateId) || "pure-ats";
  return (
    <NorthstarResumeRenderer
      data={data}
      templateId={canonicalId}
      avatarUrl={avatarUrl}
    />
  );
}
