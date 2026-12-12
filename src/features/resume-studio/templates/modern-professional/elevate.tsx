import type { ModernTemplateProps } from "./shared";
import { ALL_RESUME_SECTIONS, ResumeIdentity, ResumeSectionFlow, resumeDocumentStyle } from "./shared";

export function Elevate({ data, template }: ModernTemplateProps) {
  return (
    <article
      className="mx-auto min-h-[760px] w-full max-w-[794px] px-7 py-7 shadow-lg ring-1 ring-black/5 sm:px-12 sm:py-10"
      style={resumeDocumentStyle(template)}
      data-resume-template={template.id}
    >
      <ResumeIdentity
        data={data}
        className="border-b-2 pb-5"
        nameClassName="text-3xl font-bold tracking-tight"
        detailsClassName="mt-3 flex flex-wrap gap-x-2 gap-y-1 text-[10px]"
        style={{ borderColor: template.colors.accent }}
        nameStyle={{ fontFamily: `${template.typography.heading}, ${template.typography.fallback}`, color: template.colors.primary }}
      />
      <main className="relative mt-7 pl-5 before:absolute before:bottom-2 before:left-[3px] before:top-1 before:w-px before:bg-[var(--resume-divider)]">
        <ResumeSectionFlow
          data={data}
          template={template}
          sectionIds={ALL_RESUME_SECTIONS}
          marker
        />
      </main>
    </article>
  );
}
