import type { ComponentType } from "react";
import type { ResumeData } from "@/types";
import { getResumeTemplate } from "../registry";
import type { ResumeTemplateDefinition } from "../types";
import { BlueMatrix } from "./blue-matrix";
import { Elevate } from "./elevate";
import { ExecutiveEdge } from "./executive-edge";
import { ModernHorizon } from "./modern-horizon";
import { Prestige } from "./prestige";

type ModernTemplateId =
  | "executive-edge"
  | "modern-horizon"
  | "prestige"
  | "blue-matrix"
  | "elevate";

const MODERN_TEMPLATE_LAYOUTS: Record<
  ModernTemplateId,
  ComponentType<{ data: ResumeData; template: ResumeTemplateDefinition }>
> = {
  "executive-edge": ExecutiveEdge,
  "modern-horizon": ModernHorizon,
  prestige: Prestige,
  "blue-matrix": BlueMatrix,
  elevate: Elevate,
};

export function ModernProfessionalResume({
  data,
  templateId,
}: {
  data: ResumeData;
  templateId: string;
}) {
  const template = getResumeTemplate(templateId);
  if (!template || !(template.id in MODERN_TEMPLATE_LAYOUTS)) {
    return null;
  }
  const Layout = MODERN_TEMPLATE_LAYOUTS[template.id as ModernTemplateId];
  return <Layout data={data} template={template} />;
}
