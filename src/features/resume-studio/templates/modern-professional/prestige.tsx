import type { ModernTemplateProps } from "./shared";
import { ALL_RESUME_SECTIONS, ResumeIdentity, ResumeSectionFlow, resumeDocumentStyle } from "./shared";

export function Prestige({ data, template }: ModernTemplateProps) {
  return (
    <article
      className="mx-auto min-h-[760px] w-full max-w-[794px] px-8 py-9 shadow-lg ring-1 ring-black/5 sm:px-14 sm:py-12"
      style={resumeDocumentStyle(template)}
      data-resume-template={template.id}
    >
      <ResumeIdentity
        data={data}
        className="border-b pb-6 text-center"
        nameClassName="text-4xl font-semibold tracking-tight"
        detailsClassName="mt-3 flex flex-wrap justify-center gap-x-2 gap-y-1 text-[10px]"
        style={{ borderColor: template.colors.accent }}
        nameStyle={{ fontFamily: `${template.typography.heading}, ${template.typography.fallback}`, color: template.colors.primary }}
      />
      <div className="mx-auto mt-8 max-w-[650px]">
        <ResumeSectionFlow
          data={data}
          template={template}
          sectionIds={ALL_RESUME_SECTIONS}
          headingClassName="font-serif tracking-[0.16em]"
        />
      </div>
    </article>
  );
}
