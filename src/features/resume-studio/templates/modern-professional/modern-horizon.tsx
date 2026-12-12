import type { ModernTemplateProps } from "./shared";
import { ALL_RESUME_SECTIONS, ResumeIdentity, ResumeSectionFlow, resumeDocumentStyle } from "./shared";

export function ModernHorizon({ data, template }: ModernTemplateProps) {
  return (
    <article
      className="mx-auto min-h-[760px] w-full max-w-[794px] px-7 py-7 shadow-lg ring-1 ring-black/5 sm:px-12 sm:py-10"
      style={resumeDocumentStyle(template)}
      data-resume-template={template.id}
    >
      <ResumeIdentity
        data={data}
        className="relative overflow-hidden px-6 py-5"
        nameClassName="text-3xl font-extrabold tracking-tight"
        detailsClassName="mt-3 flex flex-wrap gap-x-2 gap-y-1 text-[10px]"
        style={{ backgroundColor: template.colors.primary, color: "#FFFFFF" }}
        nameStyle={{ fontFamily: `${template.typography.heading}, ${template.typography.fallback}` }}
      />
      <div className="mt-7">
        <ResumeSectionFlow data={data} template={template} sectionIds={ALL_RESUME_SECTIONS} />
      </div>
    </article>
  );
}
