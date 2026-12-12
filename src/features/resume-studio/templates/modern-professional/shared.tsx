import type { CSSProperties, ReactNode } from "react";
import type { ResumeData } from "@/types";
import type { ResumeTemplateDefinition, ResumeSectionId } from "../types";

export interface ModernTemplateProps {
  data: ResumeData;
  template: ResumeTemplateDefinition;
}

const SECTION_LABELS: Record<ResumeSectionId, string> = {
  personalDetails: "Contact",
  professionalSummary: "Professional Summary",
  skills: "Skills",
  education: "Education",
  experience: "Work Experience",
  projects: "Projects",
  certifications: "Certifications",
  achievements: "Achievements",
  languages: "Languages",
  customSections: "Additional Information",
};

const SECTION_ORDER: ResumeSectionId[] = [
  "professionalSummary",
  "experience",
  "education",
  "skills",
  "projects",
  "certifications",
  "achievements",
  "languages",
  "customSections",
];

export function getSectionLabel(data: ResumeData, id: ResumeSectionId) {
  return data.sections?.find((section) => section.id === id)?.title || SECTION_LABELS[id];
}

export function sectionIsEnabled(data: ResumeData, id: ResumeSectionId) {
  return data.sections?.find((section) => section.id === id)?.enabled ?? true;
}

export function getOrderedSections(
  data: ResumeData,
  sectionIds: readonly ResumeSectionId[]
) {
  const requested = new Set(sectionIds);
  const customOrder = new Map(
    (data.sections || []).map((section) => [section.id, section.order])
  );
  return SECTION_ORDER
    .filter((id) => requested.has(id) && sectionIsEnabled(data, id) && hasContent(data, id))
    .sort((left, right) => {
      const leftOrder = customOrder.get(left) ?? SECTION_ORDER.indexOf(left);
      const rightOrder = customOrder.get(right) ?? SECTION_ORDER.indexOf(right);
      return leftOrder - rightOrder;
    });
}

export function hasContent(data: ResumeData, id: ResumeSectionId) {
  switch (id) {
    case "professionalSummary":
      return Boolean(data.professionalSummary?.trim());
    case "experience":
      return data.experience?.some((item) =>
        [item.position, item.company, item.location, item.description].some((value) => value?.trim())
      ) || false;
    case "education":
      return data.education?.some((item) =>
        [item.institution, item.degree, item.field, item.description].some((value) => value?.trim())
      ) || false;
    case "skills":
      return Boolean(data.skills?.some((skill) => skill.name?.trim()));
    case "projects":
      return data.projects?.some((item) =>
        [item.name, item.role, item.description, item.link].some((value) => value?.trim())
      ) || false;
    case "certifications":
      return data.certifications?.some((item) =>
        [item.name, item.issuer, item.issueDate, item.credentialId, item.link].some((value) => value?.trim())
      ) || false;
    case "achievements":
      return data.achievements?.some((item) =>
        [item.title, item.date, item.description].some((value) => value?.trim())
      ) || false;
    case "languages":
      return Boolean(data.languages?.some((item) => item.name?.trim()));
    case "customSections":
      return data.customSections?.some((item) =>
        item.title?.trim() && item.content?.trim()
      ) || false;
    default:
      return false;
  }
}

function safeHref(value: string) {
  const trimmed = value.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : undefined;
}

export function ResumeIdentity({
  data,
  className = "",
  nameClassName = "",
  detailsClassName = "",
  style,
  nameStyle,
}: {
  data: ResumeData;
  className?: string;
  nameClassName?: string;
  detailsClassName?: string;
  style?: CSSProperties;
  nameStyle?: CSSProperties;
}) {
  const personal = data.personalDetails;
  const contacts = [
    personal.email?.trim()
      ? { label: personal.email.trim(), href: `mailto:${personal.email.trim()}` }
      : null,
    personal.phone?.trim()
      ? { label: personal.phone.trim(), href: `tel:${personal.phone.trim()}` }
      : null,
    personal.location?.trim()
      ? { label: personal.location.trim() }
      : null,
    personal.website?.trim()
      ? { label: "Website", href: safeHref(personal.website) }
      : null,
    personal.linkedin?.trim()
      ? { label: "LinkedIn", href: safeHref(personal.linkedin) }
      : null,
    personal.github?.trim()
      ? { label: "GitHub", href: safeHref(personal.github) }
      : null,
  ].filter((item): item is { label: string; href?: string } => item !== null);

  return (
    <header className={className} style={style}>
      {personal.fullName.trim() && (
        <h1 className={nameClassName} style={nameStyle}>{personal.fullName.trim()}</h1>
      )}
      {personal.headline.trim() && (
        <p className="mt-1 text-sm font-medium">{personal.headline.trim()}</p>
      )}
      {contacts.length > 0 && (
        <div className={detailsClassName}>
          {contacts.map((contact, index) => (
            <span key={`${contact.label}-${index}`} className="inline-flex items-center gap-2">
              {index > 0 && <span aria-hidden="true" className="opacity-50">•</span>}
              {contact.href ? (
                <a href={contact.href} className="break-all underline-offset-2 hover:underline">
                  {contact.label}
                </a>
              ) : (
                <span>{contact.label}</span>
              )}
            </span>
          ))}
        </div>
      )}
    </header>
  );
}

export function ResumeSection({
  data,
  id,
  accent,
  divider,
  muted,
  headingClassName = "",
  compact = false,
  marker = false,
  headingBackground,
  headingFont,
}: {
  data: ResumeData;
  id: ResumeSectionId;
  accent: string;
  divider: string;
  muted: string;
  headingClassName?: string;
  compact?: boolean;
  marker?: boolean;
  headingBackground?: string;
  headingFont: string;
}) {
  if (!sectionIsEnabled(data, id) || !hasContent(data, id)) return null;

  const titleStyle: CSSProperties = {
    color: headingBackground ? "#FFFFFF" : accent,
    borderColor: divider,
    fontFamily: `${headingFont}, sans-serif`,
    ...(headingBackground ? { backgroundColor: headingBackground } : {}),
  };
  const itemClass = compact ? "mt-2" : "mt-3";
  const bodyClass = `text-[11px] leading-relaxed ${compact ? "text-[10px]" : ""}`;

  const content: Record<ResumeSectionId, ReactNode> = {
    personalDetails: null,
    professionalSummary: <p className={bodyClass}>{data.professionalSummary.trim()}</p>,
    experience: (
      <div className="space-y-3">
        {data.experience.filter((item) =>
          [item.position, item.company, item.location, item.description].some((value) => value?.trim())
        ).map((item, index) => (
          <article key={item.id || `${item.company}-${item.position}-${index}`} className={itemClass}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              {(item.position || item.company) && (
                <h3 className="text-xs font-semibold">
                  {[item.position, item.company].filter((value) => value?.trim()).join(" · ")}
                </h3>
              )}
              {(item.startDate || item.endDate || item.current) && (
                <p className="text-[10px]" style={{ color: muted }}>
                  {[item.startDate, item.current ? "Present" : item.endDate].filter(Boolean).join(" — ")}
                </p>
              )}
            </div>
            {item.location?.trim() && <p className="text-[10px]" style={{ color: muted }}>{item.location.trim()}</p>}
            {item.description?.trim() && <p className={`mt-1 whitespace-pre-line ${bodyClass}`}>{item.description.trim()}</p>}
          </article>
        ))}
      </div>
    ),
    education: (
      <div className="space-y-2">
        {data.education.filter((item) =>
          [item.institution, item.degree, item.field, item.description].some((value) => value?.trim())
        ).map((item, index) => (
          <article key={item.id || `${item.institution}-${index}`} className={itemClass}>
            {(item.degree || item.field) && (
              <h3 className="text-xs font-semibold">{[item.degree, item.field].filter((value) => value?.trim()).join(" · ")}</h3>
            )}
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              {item.institution?.trim() && <p className={bodyClass}>{item.institution.trim()}</p>}
              {(item.startDate || item.endDate) && <p className="text-[10px]" style={{ color: muted }}>{[item.startDate, item.endDate].filter(Boolean).join(" — ")}</p>}
            </div>
            {item.description?.trim() && <p className={`mt-1 whitespace-pre-line ${bodyClass}`}>{item.description.trim()}</p>}
          </article>
        ))}
      </div>
    ),
    skills: (
      <div className="flex flex-wrap gap-1.5">
        {data.skills.filter((skill) => skill.name?.trim()).map((skill, index) => (
          <span key={`${skill.name}-${index}`} className="rounded px-2 py-1 text-[10px] font-medium" style={{ backgroundColor: `${accent}12`, color: accent }}>
            {skill.name.trim()}{skill.proficiency?.trim() ? ` · ${skill.proficiency.trim()}` : ""}
          </span>
        ))}
      </div>
    ),
    projects: (
      <div className="space-y-3">
        {data.projects.filter((item) =>
          [item.name, item.role, item.description, item.link].some((value) => value?.trim())
        ).map((item, index) => (
          <article key={item.id || `${item.name}-${index}`} className={itemClass}>
            {(item.name || item.role) && <h3 className="text-xs font-semibold">{[item.name, item.role].filter((value) => value?.trim()).join(" · ")}</h3>}
            {item.link?.trim() && <p className="mt-0.5 text-[10px]"><a href={safeHref(item.link)} className="break-all underline underline-offset-2">{item.link.trim()}</a></p>}
            {item.description?.trim() && <p className={`mt-1 whitespace-pre-line ${bodyClass}`}>{item.description.trim()}</p>}
          </article>
        ))}
      </div>
    ),
    certifications: (
      <div className="space-y-2">
        {data.certifications.filter((item) =>
          [item.name, item.issuer, item.issueDate, item.credentialId, item.link].some((value) => value?.trim())
        ).map((item, index) => (
          <article key={item.id || `${item.name}-${index}`} className={itemClass}>
            {item.name?.trim() && <h3 className="text-xs font-semibold">{item.name.trim()}</h3>}
            {[item.issuer, item.issueDate, item.credentialId].filter((value) => value?.trim()).length > 0 && (
              <p className={bodyClass} style={{ color: muted }}>
                {[item.issuer, item.issueDate, item.credentialId].filter((value) => value?.trim()).join(" · ")}
              </p>
            )}
            {item.link?.trim() && <a className="text-[10px] underline underline-offset-2" href={safeHref(item.link)}>{item.link.trim()}</a>}
          </article>
        ))}
      </div>
    ),
    achievements: (
      <ul className="space-y-2">
        {data.achievements.filter((item) =>
          [item.title, item.date, item.description].some((value) => value?.trim())
        ).map((item, index) => (
          <li key={item.id || `${item.title}-${index}`} className={bodyClass}>
            {(item.title || item.date) && <span className="font-semibold">{[item.title, item.date].filter((value) => value?.trim()).join(" · ")}</span>}
            {item.description?.trim() && <span>{item.title?.trim() ? " — " : ""}{item.description.trim()}</span>}
          </li>
        ))}
      </ul>
    ),
    languages: (
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {data.languages.filter((item) => item.name?.trim()).map((item, index) => (
          <span key={item.id || `${item.name}-${index}`} className={bodyClass}>
            <strong>{item.name.trim()}</strong>{item.proficiency?.trim() ? ` · ${item.proficiency}` : ""}
          </span>
        ))}
      </div>
    ),
    customSections: (
      <div className="space-y-3">
        {data.customSections.filter((item) => item.title?.trim() && item.content?.trim()).map((item, index) => (
          <article key={item.id || `${item.title}-${index}`} className={itemClass}>
            <h3 className="text-xs font-semibold">{item.title.trim()}</h3>
            <p className={`mt-1 whitespace-pre-line ${bodyClass}`}>{item.content.trim()}</p>
          </article>
        ))}
      </div>
    ),
  };

  if (!content[id]) return null;
  return (
    <section className={`break-inside-avoid ${compact ? "mb-4" : "mb-6"}`}>
      <h2
        className={`mb-2 border-b pb-1.5 text-[11px] font-bold uppercase tracking-[0.12em] ${headingClassName} ${marker ? "relative pl-4" : ""}`}
        style={titleStyle}
      >
        {marker && <span aria-hidden="true" className="absolute left-0 top-[0.4em] h-2 w-2 rounded-full" style={{ backgroundColor: accent }} />}
        {getSectionLabel(data, id)}
      </h2>
      {content[id]}
    </section>
  );
}

export function ResumeSectionFlow({
  data,
  template,
  sectionIds,
  compact = false,
  marker = false,
  headingClassName = "",
  headingBackground,
}: {
  data: ResumeData;
  template: ResumeTemplateDefinition;
  sectionIds: readonly ResumeSectionId[];
  compact?: boolean;
  marker?: boolean;
  headingClassName?: string;
  headingBackground?: string;
}) {
  return (
    <>
      {getOrderedSections(data, sectionIds).map((id) => (
        <ResumeSection
          key={id}
          data={data}
          id={id}
          accent={template.colors.primary}
          divider={template.colors.divider}
          muted={template.colors.muted}
          compact={compact}
          marker={marker}
          headingClassName={headingClassName}
          headingBackground={headingBackground}
          headingFont={template.typography.heading}
        />
      ))}
    </>
  );
}

export const ALL_RESUME_SECTIONS: readonly ResumeSectionId[] = [
  "professionalSummary",
  "experience",
  "education",
  "skills",
  "projects",
  "certifications",
  "achievements",
  "languages",
  "customSections",
];

export function resumeDocumentStyle(template: ResumeTemplateDefinition): CSSProperties {
  return {
    "--resume-primary": template.colors.primary,
    "--resume-accent": template.colors.accent,
    "--resume-background": template.colors.background,
    "--resume-surface": template.colors.surface,
    "--resume-text": template.colors.text,
    "--resume-muted": template.colors.muted,
    "--resume-divider": template.colors.divider,
    fontFamily: `${template.typography.body}, ${template.typography.fallback}`,
    backgroundColor: template.colors.background,
    color: template.colors.text,
  } as CSSProperties;
}
