import React from "react";
import {
  Document,
  Image as PdfImage,
  Link as PdfLink,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import {
  adaptResumeToNorthstar,
  type NorthstarResumeModel,
  type NorthstarSectionId,
} from "@/lib/resume/northstar-adapter";
import { getCanonicalResumeTemplateId } from "@/features/resume-studio/templates/registry";
import {
  getNorthstarPhotoConfig,
  getNorthstarTheme,
  type NorthstarSkillsStyle,
  type NorthstarTheme,
} from "@/features/resume-studio/templates/northstar/themes";
import {
  resolveThemeTokens,
  type NorthstarSemanticTokens,
} from "@/features/resume-studio/templates/northstar/contrast";
import type { ResumeRecord } from "@/types";

const MM_TO_PT = 2.83464567;
const mm = (val: number) => Math.round(val * MM_TO_PT * 100) / 100;

const SIDE_SECTIONS = new Set<NorthstarSectionId>([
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

function buildStyles(theme: NorthstarTheme, tokens: NorthstarSemanticTokens) {
  const font = theme.fontFamily === "serif" ? "Times-Roman" : "Helvetica";
  const fontBold =
    theme.fontFamily === "serif" ? "Times-Bold" : "Helvetica-Bold";
  const isSidebar = theme.layout === "sidebar-masthead";
  const hasFullBleedHeader = Boolean(theme.headerBg && !isSidebar);

  const padTop = isSidebar ? 0 : hasFullBleedHeader ? 0 : mm(15);
  const padBottom = isSidebar ? mm(14) : mm(15);
  const padX = isSidebar ? 0 : mm(16);

  return StyleSheet.create({
    page: {
      backgroundColor: tokens.pageBg,
      color: tokens.primaryText,
      fontSize: 9.2,
      lineHeight: 1.42,
      fontFamily: font,
      paddingTop: padTop,
      paddingBottom: padBottom,
      paddingHorizontal: padX,
      borderTopWidth: theme.borderAccent === "top" ? mm(3.2) : 0,
      borderTopColor: tokens.accentFill,
      borderLeftWidth: theme.borderAccent === "left" ? mm(4.2) : 0,
      borderLeftColor:
        theme.northstarClass === "template-17" ? "#18212b" : tokens.accentFill,
      borderRightWidth: theme.borderAccent === "right" ? mm(3) : 0,
      borderRightColor: "#dceae5",
      borderBottomWidth: theme.borderAccent === "bottom" ? mm(4) : 0,
      borderBottomColor: tokens.accentFill,
    },
    sidebarPageRow: {
      flexDirection: "row",
      flexGrow: 1,
    },
    sidebarRail: {
      width: "31%",
      backgroundColor: tokens.railBg,
      paddingTop: mm(16),
      paddingBottom: mm(14),
      paddingHorizontal: mm(6.5),
    },
    sidebarMain: {
      width: "69%",
      paddingTop: mm(16),
      paddingBottom: mm(14),
      paddingHorizontal: mm(9),
    },
    masthead: {
      marginBottom: mm(5.5),
      paddingBottom: theme.doubleHeaderBorder ? mm(4.5) : mm(4),
      paddingTop: hasFullBleedHeader ? mm(12) : 0,
      paddingHorizontal: hasFullBleedHeader ? padX : 0,
      marginHorizontal: hasFullBleedHeader ? -padX : 0,
      backgroundColor: hasFullBleedHeader ? tokens.headerBg : undefined,
      borderBottomWidth: hasFullBleedHeader
        ? 0
        : theme.doubleHeaderBorder
          ? 2.5
          : 1,
      borderBottomColor: theme.doubleHeaderBorder
        ? tokens.accentFill
        : tokens.separator,
      flexDirection:
        theme.northstarClass === "template-18" || theme.splitHeader
          ? "row"
          : "column",
      justifyContent: theme.splitHeader ? "space-between" : "flex-start",
      alignItems:
        theme.northstarClass === "template-18"
          ? "center"
          : theme.splitHeader
            ? "flex-end"
            : theme.centeredHeader
              ? "center"
              : "flex-start",
    },
    splitLeft: {
      maxWidth: "60%",
    },
    splitRight: {
      maxWidth: "38%",
      alignItems: "flex-end",
    },
    monogram: {
      width: mm(13),
      height: mm(13),
      borderRadius: mm(6.5),
      backgroundColor: tokens.accentFill,
      alignItems: "center",
      justifyContent: "center",
      marginRight: mm(4.5),
    },
    monogramText: {
      color: tokens.accentFillText,
      fontFamily: fontBold,
      fontSize: 13,
    },
    avatarRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      width: "100%",
    },
    avatarRowLeft: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-start",
      width: "100%",
    },
    avatarIdentity: {
      flex: 1,
    },
    name: {
      fontSize: isSidebar ? 17 : 22,
      fontFamily: fontBold,
      lineHeight: 1.12,
      color: isSidebar ? tokens.railPrimaryText : tokens.headerPrimaryText,
      marginBottom: 3,
      textAlign: theme.centeredHeader ? "center" : "left",
    },
    headline: {
      fontSize: 10,
      color: isSidebar ? tokens.railSecondaryText : tokens.headerSecondaryText,
      marginBottom: 6,
      fontFamily: fontBold,
      textAlign: theme.centeredHeader ? "center" : "left",
    },
    contactWrap: {
      flexDirection: isSidebar || theme.splitHeader ? "column" : "row",
      flexWrap: "wrap",
      justifyContent: theme.centeredHeader ? "center" : "flex-start",
      alignItems: theme.splitHeader ? "flex-end" : "flex-start",
    },
    contactItem: {
      fontSize: 7.9,
      color: isSidebar ? tokens.railMutedText : tokens.headerMutedText,
      marginRight: isSidebar || theme.splitHeader ? 0 : 10,
      marginBottom: isSidebar || theme.splitHeader ? 2.5 : 2,
      textDecoration: "none",
      fontFamily: "Helvetica",
    },
    summary: {
      fontSize: 9.2,
      lineHeight: 1.46,
      color: tokens.secondaryText,
      marginBottom: mm(4.8),
      marginTop: hasFullBleedHeader ? mm(1.5) : 0,
      textAlign:
        theme.centeredHeader && theme.northstarClass === "template-21"
          ? "center"
          : "left",
    },
    twoCol: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: hasFullBleedHeader ? mm(1.5) : 0,
    },
    mainCol: {
      width: "63%",
      paddingRight: 10,
    },
    sideCol: {
      width: "35%",
      paddingLeft: 8,
      backgroundColor:
        theme.northstarClass === "template-20" ? tokens.surfaceBg : undefined,
      paddingTop: theme.northstarClass === "template-20" ? 8 : 0,
      paddingRight: theme.northstarClass === "template-20" ? 8 : 0,
      paddingBottom: theme.northstarClass === "template-20" ? 8 : 0,
      borderRadius: 3,
    },
    section: {
      marginBottom: mm(4.5),
    },
    sectionTitle: {
      fontSize: 8.2,
      fontFamily: theme.fontFamily === "serif" ? "Times-Bold" : "Helvetica-Bold",
      textTransform: "uppercase",
      letterSpacing: 1.1,
      color: theme.pillHeading ? tokens.accentFillText : tokens.headingText,
      backgroundColor: theme.pillHeading ? tokens.accentFill : undefined,
      paddingHorizontal: theme.pillHeading ? 6 : 0,
      paddingVertical: theme.pillHeading ? 2.5 : 0,
      borderBottomWidth: theme.pillHeading ? 0 : 0.75,
      borderBottomColor: tokens.separator,
      paddingBottom: theme.pillHeading ? 2.5 : 3,
      marginBottom: 6,
      alignSelf: theme.pillHeading ? "flex-start" : "stretch",
    },
    sideSectionTitle: {
      fontSize: 8,
      fontFamily: theme.fontFamily === "serif" ? "Times-Bold" : "Helvetica-Bold",
      textTransform: "uppercase",
      letterSpacing: 1,
      color: tokens.railHeadingText,
      borderBottomWidth: 0.75,
      borderBottomColor: tokens.railBorder,
      paddingBottom: 3,
      marginBottom: 5,
    },
    entry: {
      marginBottom: mm(3.2),
    },
    timelineEntry: {
      marginBottom: mm(3.2),
      borderLeftWidth: 1.75,
      borderLeftColor: tokens.accentFill,
      paddingLeft: 8,
    },
    entryHead: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      marginBottom: 1.5,
    },
    entryTitle: {
      fontSize: 9.4,
      fontFamily: fontBold,
      color: tokens.primaryText,
      maxWidth: "72%",
    },
    railEntryTitle: {
      fontSize: 9,
      fontFamily: fontBold,
      color: tokens.railPrimaryText,
      maxWidth: "72%",
    },
    entryDate: {
      fontSize: 7.7,
      color: tokens.mutedText,
      fontFamily: "Helvetica",
    },
    railEntryDate: {
      fontSize: 7.5,
      color: tokens.railMutedText,
      fontFamily: "Helvetica",
    },
    org: {
      fontSize: 8.2,
      color: tokens.accentText,
      marginBottom: 2,
    },
    railOrg: {
      fontSize: 8,
      color: tokens.railSecondaryText,
      marginBottom: 2,
    },
    link: {
      fontSize: 7.6,
      color: tokens.linkText,
      marginBottom: 2,
      textDecoration: "none",
    },
    railLink: {
      fontSize: 7.5,
      color: tokens.railSecondaryText,
      marginBottom: 2,
      textDecoration: "none",
    },
    body: {
      fontSize: 8.5,
      lineHeight: 1.4,
      color: tokens.secondaryText,
    },
    railBody: {
      fontSize: 8.2,
      lineHeight: 1.38,
      color: tokens.railSecondaryText,
    },
    bullet: {
      fontSize: 8.4,
      lineHeight: 1.38,
      color: tokens.secondaryText,
      marginBottom: 2,
      paddingLeft: 6,
    },
    skillWrap: {
      flexDirection: "row",
      flexWrap: "wrap",
    },
    skillChip: {
      backgroundColor: tokens.surfaceBg,
      borderWidth: 0.5,
      borderColor: tokens.border,
      borderRadius: 2,
      paddingHorizontal: 5,
      paddingVertical: 2.5,
      marginRight: 4,
      marginBottom: 4,
      fontSize: 7.5,
      color: tokens.primaryText,
      fontFamily: "Helvetica",
    },
    railSkillChip: {
      backgroundColor: tokens.railChipBg,
      borderWidth: 0.5,
      borderColor: tokens.railBorder,
      borderRadius: 2,
      paddingHorizontal: 5,
      paddingVertical: 2.5,
      marginRight: 4,
      marginBottom: 4,
      fontSize: 7.4,
      color: tokens.railPrimaryText,
      fontFamily: "Helvetica",
    },
    listItem: {
      fontSize: 8.2,
      color: tokens.secondaryText,
      marginBottom: 3,
    },
    railListItem: {
      fontSize: 8,
      color: tokens.railSecondaryText,
      marginBottom: 3,
    },
    footer: {
      position: "absolute",
      bottom: mm(6),
      right: isSidebar ? mm(9) : padX,
      fontSize: 7.2,
      color: tokens.mutedText,
      fontFamily: "Helvetica",
    },
  });
}

function renderSection(
  id: NorthstarSectionId,
  title: string,
  model: NorthstarResumeModel,
  styles: ReturnType<typeof buildStyles>,
  skillsStyle: NorthstarSkillsStyle,
  useTimeline: boolean,
  inRail = false
) {
  const headingStyle = inRail ? styles.sideSectionTitle : styles.sectionTitle;
  const entryTitleStyle = inRail ? styles.railEntryTitle : styles.entryTitle;
  const entryDateStyle = inRail ? styles.railEntryDate : styles.entryDate;
  const orgStyle = inRail ? styles.railOrg : styles.org;
  const bodyStyle = inRail ? styles.railBody : styles.body;
  const linkStyle = inRail ? styles.railLink : styles.link;
  const chipStyle = inRail ? styles.railSkillChip : styles.skillChip;
  const listItemStyle = inRail ? styles.railListItem : styles.listItem;

  switch (id) {
    case "summary":
      if (!model.summary) return null;
      return (
        <View style={styles.section} key="summary">
          <Text style={headingStyle} minPresenceAhead={36}>
            {title}
          </Text>
          <Text style={bodyStyle}>{model.summary}</Text>
        </View>
      );

    case "experience":
      if (!model.experience.length) return null;
      return (
        <View style={styles.section} key="experience">
          <Text style={headingStyle} minPresenceAhead={36}>
            {title}
          </Text>
          {model.experience.map((item) => (
            <View
              style={useTimeline ? styles.timelineEntry : styles.entry}
              key={item.id}
              wrap={false}
            >
              <View style={styles.entryHead}>
                <Text style={entryTitleStyle}>
                  {item.role || item.company}
                </Text>
                {item.dates ? (
                  <Text style={entryDateStyle}>{item.dates}</Text>
                ) : null}
              </View>
              {(item.role && item.company) || item.location ? (
                <Text style={orgStyle}>
                  {[item.role ? item.company : "", item.location]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
              ) : null}
              {item.bullets.map((bullet, idx) => (
                <Text style={styles.bullet} key={idx}>
                  • {bullet}
                </Text>
              ))}
            </View>
          ))}
        </View>
      );

    case "education":
      if (!model.education.length) return null;
      return (
        <View style={styles.section} key="education">
          <Text style={headingStyle} minPresenceAhead={36}>
            {title}
          </Text>
          {model.education.map((item) => (
            <View style={styles.entry} key={item.id} wrap={false}>
              <View style={styles.entryHead}>
                <Text style={entryTitleStyle}>
                  {item.degree || item.school}
                </Text>
                {item.dates ? (
                  <Text style={entryDateStyle}>{item.dates}</Text>
                ) : null}
              </View>
              {item.degree && item.school ? (
                <Text style={orgStyle}>{item.school}</Text>
              ) : null}
              {item.description ? (
                <Text style={bodyStyle}>{item.description}</Text>
              ) : null}
            </View>
          ))}
        </View>
      );

    case "skills":
      if (!model.skills.length) return null;
      return (
        <View style={styles.section} key="skills">
          <Text style={headingStyle} minPresenceAhead={36}>
            {title}
          </Text>
          {skillsStyle === "inline" ? (
            <Text style={bodyStyle}>
              {model.skills
                .map((s) => (s.meta ? `${s.name} (${s.meta})` : s.name))
                .join(" · ")}
            </Text>
          ) : skillsStyle === "list" ? (
            <View>
              {model.skills.map((skill) => (
                <Text style={listItemStyle} key={skill.name}>
                  • {skill.name}
                  {skill.meta ? ` — ${skill.meta}` : ""}
                </Text>
              ))}
            </View>
          ) : (
            <View style={styles.skillWrap}>
              {model.skills.map((skill) => (
                <Text style={chipStyle} key={skill.name}>
                  {skill.name}
                  {skill.meta ? ` · ${skill.meta}` : ""}
                </Text>
              ))}
            </View>
          )}
        </View>
      );

    case "projects":
      if (!model.projects.length) return null;
      return (
        <View style={styles.section} key="projects">
          <Text style={headingStyle} minPresenceAhead={36}>
            {title}
          </Text>
          {model.projects.map((item) => (
            <View style={styles.entry} key={item.id} wrap={false}>
              <View style={styles.entryHead}>
                <Text style={entryTitleStyle}>{item.name}</Text>
                {item.dates ? (
                  <Text style={entryDateStyle}>{item.dates}</Text>
                ) : null}
              </View>
              {item.detail ? <Text style={orgStyle}>{item.detail}</Text> : null}
              {item.href ? (
                <PdfLink src={item.href} style={linkStyle}>
                  {item.link}
                </PdfLink>
              ) : item.link ? (
                <Text style={linkStyle}>{item.link}</Text>
              ) : null}
              {item.description ? (
                <Text style={bodyStyle}>{item.description}</Text>
              ) : null}
            </View>
          ))}
        </View>
      );

    case "certifications":
      if (!model.certifications.length) return null;
      return (
        <View style={styles.section} key="certifications">
          <Text style={headingStyle} minPresenceAhead={36}>
            {title}
          </Text>
          {model.certifications.map((item) => (
            <View style={styles.entry} key={item.id} wrap={false}>
              <Text style={listItemStyle}>
                {item.name}
                {item.issuer || item.issueDate
                  ? ` — ${[item.issuer, item.issueDate].filter(Boolean).join(" · ")}`
                  : ""}
                {item.credentialId ? ` (ID: ${item.credentialId})` : ""}
              </Text>
              {item.href ? (
                <PdfLink src={item.href} style={linkStyle}>
                  {item.link}
                </PdfLink>
              ) : null}
            </View>
          ))}
        </View>
      );

    case "achievements":
      if (!model.achievements.length) return null;
      return (
        <View style={styles.section} key="achievements">
          <Text style={headingStyle} minPresenceAhead={36}>
            {title}
          </Text>
          {model.achievements.map((item) => (
            <View style={styles.entry} key={item.id} wrap={false}>
              <Text style={listItemStyle}>
                {item.title}
                {item.date ? ` (${item.date})` : ""}
              </Text>
              {item.description ? (
                <Text style={bodyStyle}>{item.description}</Text>
              ) : null}
            </View>
          ))}
        </View>
      );

    case "languages":
      if (!model.languages.length) return null;
      return (
        <View style={styles.section} key="languages">
          <Text style={headingStyle} minPresenceAhead={36}>
            {title}
          </Text>
          {model.languages.map((item) => (
            <Text style={listItemStyle} key={item.id}>
              {item.name}
              {item.proficiency ? ` — ${item.proficiency}` : ""}
            </Text>
          ))}
        </View>
      );

    default:
      return null;
  }
}

function ResumePdf({
  resume,
  avatarDataUri,
}: {
  resume: ResumeRecord;
  avatarDataUri?: string | null;
}) {
  const canonicalId =
    getCanonicalResumeTemplateId(resume.template_id) || "pure-ats";
  const theme = getNorthstarTheme(canonicalId);
  const tokens = resolveThemeTokens(theme);
  const photoCfg = getNorthstarPhotoConfig(theme);
  const showPhoto = Boolean(resume.resume_data.includePhoto && avatarDataUri);
  const photoSizePt = mm(photoCfg.sizeMm);
  const photoRadius =
    photoCfg.shape === "circle" ? Math.round(photoSizePt / 2) : 5;
  const styles = buildStyles(theme, tokens);
  const model = adaptResumeToNorthstar(resume.resume_data);

  const renderPdfAvatar = (marginStyle?: {
    marginRight?: number;
    marginLeft?: number;
    marginBottom?: number;
    alignSelf?: "center" | "flex-start";
  }) => {
    if (!showPhoto || !avatarDataUri) return null;
    return (
      <PdfImage
        src={avatarDataUri}
        style={{
          width: photoSizePt,
          height: photoSizePt,
          borderRadius: photoRadius,
          objectFit: "cover",
          borderWidth: 1,
          borderColor:
            theme.layout === "sidebar-masthead"
              ? tokens.railBorder
              : tokens.border,
          ...marginStyle,
        }}
      />
    );
  };

  const enabled = model.sections.filter((s) => s.enabled);
  const summaryConfig = enabled.find((s) => s.id === "summary");
  const orderedNonSummary = enabled.filter((s) => s.id !== "summary");
  const mainSections = orderedNonSummary.filter(
    (s) => !SIDE_SECTIONS.has(s.id)
  );
  const sideSections = orderedNonSummary.filter((s) => SIDE_SECTIONS.has(s.id));

  const contactNodes = model.personal.contacts.map((c, idx) =>
    c.href ? (
      <PdfLink key={idx} src={c.href} style={styles.contactItem}>
        {c.value}
      </PdfLink>
    ) : (
      <Text key={idx} style={styles.contactItem}>
        {c.value}
      </Text>
    )
  );

  const customNodes = model.customSections
    .filter((s) => s.content)
    .map((sec) => (
      <View style={styles.section} key={sec.id} wrap={false}>
        <Text style={styles.sectionTitle} minPresenceAhead={36}>
          {sec.title}
        </Text>
        <Text style={styles.body}>{sec.content}</Text>
      </View>
    ));

  const footer = (
    <Text
      fixed
      style={styles.footer}
      render={({ pageNumber, totalPages }) =>
        totalPages > 1 ? `Page ${pageNumber} of ${totalPages}` : ""
      }
    />
  );

  if (theme.layout === "sidebar-masthead") {
    return (
      <Document title={resume.title} author={model.personal.name || "Aptivio AI"}>
        <Page size="A4" style={styles.page}>
          <View style={styles.sidebarPageRow}>
            <View style={styles.sidebarRail}>
              {showPhoto ? renderPdfAvatar({ marginBottom: 10 }) : null}
              <Text style={styles.name}>
                {model.personal.name || "Your Name"}
              </Text>
              {model.personal.title ? (
                <Text style={styles.headline}>{model.personal.title}</Text>
              ) : null}
              <View style={styles.contactWrap}>{contactNodes}</View>
              <View style={{ marginTop: 14 }}>
                {sideSections.map((s) =>
                  renderSection(
                    s.id,
                    s.title,
                    model,
                    styles,
                    theme.skillsStyle,
                    Boolean(theme.timeline),
                    true
                  )
                )}
              </View>
            </View>
            <View style={styles.sidebarMain}>
              {summaryConfig && model.summary
                ? renderSection(
                    "summary",
                    summaryConfig.title,
                    model,
                    styles,
                    theme.skillsStyle,
                    false,
                    false
                  )
                : null}
              {mainSections.map((s) =>
                renderSection(
                  s.id,
                  s.title,
                  model,
                  styles,
                  theme.skillsStyle,
                  Boolean(theme.timeline),
                  false
                )
              )}
              {customNodes}
            </View>
          </View>
          {footer}
        </Page>
      </Document>
    );
  }

  return (
    <Document title={resume.title} author={model.personal.name || "Aptivio AI"}>
      <Page size="A4" style={styles.page}>
        <View style={styles.masthead}>
          {theme.northstarClass === "template-18" && !showPhoto ? (
            <View style={styles.monogram}>
              <Text style={styles.monogramText}>
                {getInitials(model.personal.name)}
              </Text>
            </View>
          ) : null}
          {showPhoto && photoCfg.placement === "header-center"
            ? renderPdfAvatar({ marginBottom: 8, alignSelf: "center" })
            : null}
          {theme.splitHeader ? (
            <>
              <View style={styles.splitLeft}>
                <View style={showPhoto ? styles.avatarRowLeft : undefined}>
                  {showPhoto && photoCfg.placement === "header-left"
                    ? renderPdfAvatar({ marginRight: 10 })
                    : null}
                  <View style={showPhoto ? styles.avatarIdentity : undefined}>
                    <Text style={styles.name}>
                      {model.personal.name || "Your Name"}
                    </Text>
                    {model.personal.title ? (
                      <Text style={styles.headline}>{model.personal.title}</Text>
                    ) : null}
                  </View>
                  {showPhoto && photoCfg.placement === "header-right"
                    ? renderPdfAvatar({ marginLeft: 10 })
                    : null}
                </View>
              </View>
              <View style={styles.splitRight}>
                <View style={styles.contactWrap}>{contactNodes}</View>
              </View>
            </>
          ) : showPhoto &&
            (photoCfg.placement === "header-left" ||
              photoCfg.placement === "header-right") ? (
            <View
              style={
                photoCfg.placement === "header-left"
                  ? styles.avatarRowLeft
                  : styles.avatarRow
              }
            >
              {photoCfg.placement === "header-left"
                ? renderPdfAvatar({ marginRight: 12 })
                : null}
              <View style={styles.avatarIdentity}>
                <Text style={styles.name}>
                  {model.personal.name || "Your Name"}
                </Text>
                {model.personal.title ? (
                  <Text style={styles.headline}>{model.personal.title}</Text>
                ) : null}
                <View style={styles.contactWrap}>{contactNodes}</View>
              </View>
              {photoCfg.placement === "header-right"
                ? renderPdfAvatar({ marginLeft: 12 })
                : null}
            </View>
          ) : (
            <View>
              <Text style={styles.name}>
                {model.personal.name || "Your Name"}
              </Text>
              {model.personal.title ? (
                <Text style={styles.headline}>{model.personal.title}</Text>
              ) : null}
              <View style={styles.contactWrap}>{contactNodes}</View>
            </View>
          )}
        </View>

        {summaryConfig && model.summary ? (
          <Text style={styles.summary}>{model.summary}</Text>
        ) : null}

        {theme.layout === "single-col" ? (
          <View>
            {orderedNonSummary.map((s) =>
              renderSection(
                s.id,
                s.title,
                model,
                styles,
                theme.skillsStyle,
                Boolean(theme.timeline),
                false
              )
            )}
            {customNodes}
          </View>
        ) : (
          <View style={styles.twoCol}>
            <View style={styles.mainCol}>
              {mainSections.map((s) =>
                renderSection(
                  s.id,
                  s.title,
                  model,
                  styles,
                  theme.skillsStyle,
                  Boolean(theme.timeline),
                  false
                )
              )}
              {customNodes}
            </View>
            <View style={styles.sideCol}>
              {sideSections.map((s) =>
                renderSection(
                  s.id,
                  s.title,
                  model,
                  styles,
                  theme.skillsStyle,
                  Boolean(theme.timeline),
                  false
                )
              )}
            </View>
          </View>
        )}
        {footer}
      </Page>
    </Document>
  );
}

export async function renderResumePdf(
  resume: ResumeRecord,
  options?: { avatarDataUri?: string | null }
): Promise<Buffer> {
  return renderToBuffer(
    <ResumePdf resume={resume} avatarDataUri={options?.avatarDataUri} />
  );
}
