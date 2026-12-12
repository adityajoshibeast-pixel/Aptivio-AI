import type { ModernTemplateProps } from "./shared";
import { ResumeIdentity, ResumeSectionFlow, resumeDocumentStyle } from "./shared";

const SIDEBAR_SECTIONS = ["skills", "education", "certifications", "languages"] as const;
const MAIN_SECTIONS = ["professionalSummary", "experience", "projects", "achievements", "customSections"] as const;

export function ExecutiveEdge({ data, template }: ModernTemplateProps) {
  return (
    <article
      className="mx-auto min-h-[760px] w-full max-w-[794px] overflow-hidden shadow-lg ring-1 ring-black/5"
      style={resumeDocumentStyle(template)}
      data-resume-template={template.id}
    >
      <ResumeIdentity
        data={data}
        className="border-b px-7 py-6 sm:px-10"
        nameClassName="text-3xl font-bold tracking-tight"
        detailsClassName="mt-3 flex flex-wrap gap-x-2 gap-y-1 text-[10px]"
        style={{ borderColor: template.colors.divider }}
        nameStyle={{ color: template.colors.primary, fontFamily: `${template.typography.heading}, ${template.typography.fallback}` }}
      />
      <div className="grid min-h-[650px] grid-cols-1 sm:grid-cols-[minmax(145px,30%)_1fr]">
        <aside className="order-2 px-5 py-7 sm:order-1" style={{ backgroundColor: template.colors.surface }}>
          <ResumeSectionFlow data={data} template={template} sectionIds={SIDEBAR_SECTIONS} compact headingClassName="tracking-[0.1em]" />
        </aside>
        <main className="order-1 px-6 py-7 sm:order-2 sm:px-8">
          <ResumeSectionFlow data={data} template={template} sectionIds={MAIN_SECTIONS} />
        </main>
      </div>
    </article>
  );
}
