import "./northstar.css";
import type { ResumeData } from "@/types";
import {
  adaptResumeToNorthstar,
  type NorthstarResumeModel,
  type NorthstarSectionId,
} from "@/lib/resume/northstar-adapter";
import type { ResumeTemplateId } from "../registry";
import {
  getNorthstarPhotoConfig,
  getNorthstarTheme,
  type NorthstarSkillsStyle,
} from "./themes";
import { resolveThemeTokens } from "./contrast";

const SIDE_SECTION_IDS = new Set<NorthstarSectionId>([
  "education",
  "skills",
  "certifications",
  "languages",
  "achievements",
]);

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function renderSectionBody(
  id: NorthstarSectionId,
  model: NorthstarResumeModel,
  skillsStyle: NorthstarSkillsStyle,
  useTimeline: boolean
) {
  switch (id) {
    case "summary":
      if (!model.summary) return null;
      return <p className="ns-summary">{model.summary}</p>;

    case "experience":
      if (model.experience.length === 0) return null;
      return (
        <div className={useTimeline ? "ns-timeline" : undefined}>
          {model.experience.map((item) => (
            <article className="ns-entry" key={item.id}>
              <div className="ns-entry-head">
                <div>
                  <h3>{item.role || item.company}</h3>
                  <p className="ns-org">
                    {[item.role ? item.company : "", item.location]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                {item.dates && <time>{item.dates}</time>}
              </div>
              {item.bullets.length > 0 && (
                <ul className="ns-bullets">
                  {item.bullets.map((bullet, idx) => (
                    <li key={idx}>{bullet}</li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      );

    case "education":
      if (model.education.length === 0) return null;
      return model.education.map((item) => (
        <article className="ns-entry" key={item.id}>
          <div className="ns-entry-head">
            <div>
              <h3>{item.degree || item.school}</h3>
              {item.degree && item.school && (
                <p className="ns-org">{item.school}</p>
              )}
            </div>
            {item.dates && <time>{item.dates}</time>}
          </div>
          {item.description && <p className="ns-desc">{item.description}</p>}
        </article>
      ));

    case "skills":
      if (model.skills.length === 0) return null;
      if (skillsStyle === "inline") {
        return (
          <p className="ns-skills-inline">
            {model.skills
              .map((s) => (s.meta ? `${s.name} (${s.meta})` : s.name))
              .join(" · ")}
          </p>
        );
      }
      if (skillsStyle === "list") {
        return (
          <ul className="ns-list">
            {model.skills.map((skill) => (
              <li key={skill.name}>
                <span>{skill.name}</span>
                {skill.meta && (
                  <span className="ns-skill-meta"> — {skill.meta}</span>
                )}
              </li>
            ))}
          </ul>
        );
      }
      return (
        <ul className="ns-skill-grid">
          {model.skills.map((skill) => (
            <li key={skill.name}>
              <span>{skill.name}</span>
              {skill.meta && (
                <span className="ns-skill-meta"> · {skill.meta}</span>
              )}
            </li>
          ))}
        </ul>
      );

    case "projects":
      if (model.projects.length === 0) return null;
      return model.projects.map((item) => (
        <article className="ns-entry" key={item.id}>
          <div className="ns-entry-head">
            <div>
              <h3>{item.name}</h3>
              {item.detail && <p className="ns-org">{item.detail}</p>}
            </div>
            {item.dates && <time>{item.dates}</time>}
          </div>
          {item.href ? (
            <a
              className="ns-meta-link"
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
            >
              {item.link}
            </a>
          ) : (
            item.link && <p className="ns-meta-link">{item.link}</p>
          )}
          {item.description && <p className="ns-desc">{item.description}</p>}
        </article>
      ));

    case "certifications":
      if (model.certifications.length === 0) return null;
      return (
        <ul className="ns-list">
          {model.certifications.map((item) => (
            <li key={item.id}>
              <strong>{item.name}</strong>
              {(item.issuer || item.issueDate) && (
                <span>
                  {" "}
                  — {[item.issuer, item.issueDate].filter(Boolean).join(" · ")}
                </span>
              )}
              {item.credentialId && <span> (ID: {item.credentialId})</span>}
              {item.href && (
                <>
                  {" "}
                  <a
                    className="ns-meta-link"
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {item.link}
                  </a>
                </>
              )}
            </li>
          ))}
        </ul>
      );

    case "achievements":
      if (model.achievements.length === 0) return null;
      return (
        <ul className="ns-list">
          {model.achievements.map((item) => (
            <li key={item.id}>
              <strong>{item.title}</strong>
              {item.date && <span> ({item.date})</span>}
              {item.description && <p className="ns-desc">{item.description}</p>}
            </li>
          ))}
        </ul>
      );

    case "languages":
      if (model.languages.length === 0) return null;
      return (
        <ul className="ns-list">
          {model.languages.map((item) => (
            <li key={item.id}>
              {item.name}
              {item.proficiency ? ` — ${item.proficiency}` : ""}
            </li>
          ))}
        </ul>
      );

    default:
      return null;
  }
}

export function NorthstarResumeRenderer({
  data,
  templateId,
  avatarUrl,
}: {
  data: ResumeData;
  templateId: ResumeTemplateId;
  avatarUrl?: string | null;
}) {
  const theme = getNorthstarTheme(templateId);
  const tokens = resolveThemeTokens(theme);
  const photoCfg = getNorthstarPhotoConfig(theme);
  const showPhoto = Boolean(data.includePhoto && avatarUrl);
  const model = adaptResumeToNorthstar(data);

  const cssVars = {
    "--ns-ink": tokens.primaryText,
    "--ns-muted": tokens.mutedText,
    "--ns-accent": tokens.accentText,
    "--ns-heading": tokens.headingText,
    "--ns-accent-fill": tokens.accentFill,
    "--ns-accent-fill-text": tokens.accentFillText,
    "--ns-paper": tokens.pageBg,
    "--ns-soft": tokens.surfaceBg,
    "--ns-line": tokens.border,
  } as React.CSSProperties;

  const enabledSections = model.sections.filter((s) => s.enabled);
  const summaryConfig = enabledSections.find((s) => s.id === "summary");
  const orderedNonSummary = enabledSections.filter((s) => s.id !== "summary");
  const mainSections = orderedNonSummary.filter(
    (s) => !SIDE_SECTION_IDS.has(s.id)
  );
  const sideSections = orderedNonSummary.filter((s) =>
    SIDE_SECTION_IDS.has(s.id)
  );

  const renderAvatar = (extraClass = "") => {
    if (!showPhoto || !avatarUrl) return null;
    const shapeCls =
      photoCfg.shape === "circle" ? "ns-avatar-circle" : "ns-avatar-rounded";
    const size = `${photoCfg.sizeMm}mm`;
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={avatarUrl}
        alt={`${model.personal.name || "Applicant"} profile picture`}
        className={`ns-avatar ${shapeCls} ${extraClass}`.trim()}
        style={{ width: size, height: size }}
      />
    );
  };

  const renderSection = (section: (typeof enabledSections)[number]) => {
    const body = renderSectionBody(
      section.id,
      model,
      theme.skillsStyle,
      Boolean(theme.timeline)
    );
    if (!body) return null;
    return (
      <section className="ns-section" key={section.id}>
        <h2>{section.title}</h2>
        {body}
      </section>
    );
  };

  const renderContacts = () => {
    if (model.personal.contacts.length === 0) return null;
    return (
      <div className="ns-contact">
        {model.personal.contacts.map((c) =>
          c.href ? (
            <a
              key={`${c.label}-${c.value}`}
              href={c.href}
              target={c.href.startsWith("mailto:") ? undefined : "_blank"}
              rel={
                c.href.startsWith("mailto:")
                  ? undefined
                  : "noopener noreferrer"
              }
            >
              {c.value}
            </a>
          ) : (
            <span key={`${c.label}-${c.value}`}>{c.value}</span>
          )
        )}
      </div>
    );
  };

  const customNodes = model.customSections.map((sec) => {
    if (!sec.content) return null;
    return (
      <section className="ns-section" key={sec.id}>
        <h2>{sec.title}</h2>
        <p className="ns-desc">{sec.content}</p>
      </section>
    );
  });

  if (theme.layout === "sidebar-masthead") {
    return (
      <article
        className={`ns-resume ${theme.northstarClass}`}
        style={cssVars}
        data-template-id={templateId}
        data-layout="sidebar-masthead"
        data-photo-placement={showPhoto ? photoCfg.placement : "none"}
        aria-label={`Resume preview — ${theme.northstarLabel}`}
      >
        <aside className="ns-masthead-rail">
          {showPhoto && renderAvatar("ns-avatar-rail")}
          <h1>{model.personal.name || "Your Name"}</h1>
          {model.personal.title && (
            <p className="ns-title">{model.personal.title}</p>
          )}
          {renderContacts()}
          <div style={{ marginTop: "20px" }}>
            {sideSections.map(renderSection)}
          </div>
        </aside>
        <div className="ns-content-col">
          {summaryConfig && model.summary && (
            <section className="ns-section">
              <h2>{summaryConfig.title}</h2>
              <p className="ns-summary">{model.summary}</p>
            </section>
          )}
          {mainSections.map(renderSection)}
          {customNodes}
        </div>
      </article>
    );
  }

  const mastheadClass = theme.centeredHeader
    ? "ns-masthead ns-centered"
    : "ns-masthead";

  const showMonogram = theme.northstarClass === "template-18" && !showPhoto;

  return (
    <article
      className={`ns-resume ${theme.northstarClass}`}
      style={cssVars}
      data-template-id={templateId}
      data-layout={theme.layout}
      data-photo-placement={showPhoto ? photoCfg.placement : "none"}
      aria-label={`Resume preview — ${theme.northstarLabel}`}
    >
      <header className={mastheadClass}>
        {showMonogram && (
          <div className="ns-monogram" aria-hidden="true">
            {getInitials(model.personal.name)}
          </div>
        )}
        {showPhoto && photoCfg.placement === "header-center" && (
          renderAvatar("ns-avatar-center")
        )}
        {theme.splitHeader ? (
          <>
            <div className={showPhoto ? "ns-masthead-row ns-masthead-row-left" : undefined}>
              {showPhoto && photoCfg.placement === "header-left" && renderAvatar()}
              <div className={showPhoto ? "ns-masthead-identity" : undefined}>
                <h1>{model.personal.name || "Your Name"}</h1>
                {model.personal.title && (
                  <p className="ns-title">{model.personal.title}</p>
                )}
              </div>
              {showPhoto && photoCfg.placement === "header-right" && renderAvatar()}
            </div>
            {renderContacts()}
          </>
        ) : showPhoto &&
          (photoCfg.placement === "header-left" ||
            photoCfg.placement === "header-right") ? (
          <div
            className={
              photoCfg.placement === "header-left"
                ? "ns-masthead-row ns-masthead-row-left"
                : "ns-masthead-row"
            }
          >
            {photoCfg.placement === "header-left" && renderAvatar()}
            <div className="ns-masthead-identity">
              <h1>{model.personal.name || "Your Name"}</h1>
              {model.personal.title && (
                <p className="ns-title">{model.personal.title}</p>
              )}
              {renderContacts()}
            </div>
            {photoCfg.placement === "header-right" && renderAvatar()}
          </div>
        ) : (
          <div>
            <h1>{model.personal.name || "Your Name"}</h1>
            {model.personal.title && (
              <p className="ns-title">{model.personal.title}</p>
            )}
            {renderContacts()}
          </div>
        )}
      </header>

      {summaryConfig && model.summary && (
        <p className="ns-summary">{model.summary}</p>
      )}

      {theme.layout === "single-col" ? (
        <div className="ns-single-col">
          {orderedNonSummary.map(renderSection)}
          {customNodes}
        </div>
      ) : (
        <div className="ns-two-col">
          <div>
            {mainSections.map(renderSection)}
            {customNodes}
          </div>
          <aside className="ns-side">{sideSections.map(renderSection)}</aside>
        </div>
      )}
    </article>
  );
}
