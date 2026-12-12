import type { ModernTemplateProps } from "./shared";
import { ResumeIdentity, ResumeSectionFlow, resumeDocumentStyle } from "./shared";

const SIDEBAR_SECTIONS = ["skills", "certifications", "languages"] as const;
const MAIN_SECTIONS = ["professionalSummary", "experience", "education", "projects", "achievements", "customSections"] as const;

export function BlueMatrix({ data, template }: ModernTemplateProps) {
  return (
    <article
      className="mx-auto min-h-[760px] w-full max-w-[794px] overflow-hidden shadow-lg ring-1 ring-black/5"
      style={resumeDocumentStyle(template)}
      data-resume-template={template.id}
    >
      <ResumeIdentity
        data={data}
        className="relative border-b-4 px-7 py-6 sm:px-10"
        nameClassName="text-3xl font-bold tracking-tight"
        detailsClassName="mt-3 flex flex-wrap gap-x-2 gap-y-1 text-[10px]"
        style={{ borderColor: template.colors.primary }}
        nameStyle={{ fontFamily: `${template.typography.heading}, ${template.typography.fallback}`, color: template.colors.primary }}
      />
      <div className="grid min-h-[650px] grid-cols-1 sm:grid-cols-[minmax(155px,34%)_1fr]">
        <aside className="order-2 px-5 py-7 sm:order-1" style={{ backgroundColor: template.colors.surface }}>
          <ResumeSectionFlow data={data} template={template} sectionIds={SIDEBAR_SECTIONS} compact headingClassName="border-0 px-2 py-1 text-white" headingBackground={template.colors.primary} />
        </aside>
        <main className="order-1 px-6 py-7 sm:order-2 sm:px-8">
          <ResumeSectionFlow data={data} template={template} sectionIds={MAIN_SECTIONS} headingClassName="border-l-4 pl-2" />
        </main>
      </div>
    </article>
  );
}
