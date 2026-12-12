import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthVerificationError,
  verifyFirebaseToken,
} from "@/lib/server/verify-firebase-token";
import { getOwnedResume } from "@/lib/resume/ownership";
import { CanvaAuthError, CanvaConfigError } from "@/lib/canva/auth";
import {
  CanvaApiError,
  createAutofillJob,
  getBrandTemplateDataset,
  getDesignDataset,
} from "@/lib/canva/client";
import { mapResumeToCanvaDataset } from "@/lib/canva/field-mapping";
import {
  CanvaStorageError,
  getCanvaDesign,
  saveCanvaDesign,
} from "@/lib/canva/store";
import { getStarterTemplate } from "@/lib/canva/template-catalog";
import { getValidCanvaAccessToken } from "@/lib/canva/token-manager";

const requestSchema = z
  .object({
    resumeId: z.string().uuid("Invalid resume record ID."),
    source: z.enum(["preset", "brand_template", "design"]).optional(),
    presetId: z.string().trim().max(80).optional(),
    brandTemplateId: z.string().trim().max(120).optional(),
    designId: z.string().trim().max(120).optional(),
    brandTemplateTitle: z.string().trim().max(255).optional(),
    overrides: z.record(z.string(), z.string().nullable()).optional(),
  })
  .superRefine((value, ctx) => {
    const source =
      value.source ||
      (value.presetId
        ? "preset"
        : value.brandTemplateId
          ? "brand_template"
          : value.designId
            ? "design"
            : null);

    if (!source) {
      ctx.addIssue({
        code: "custom",
        message: "Choose a Canva template first.",
        path: ["source"],
      });
      return;
    }
    if (source === "preset" && !value.presetId) {
      ctx.addIssue({
        code: "custom",
        message: "A curated template ID is required.",
        path: ["presetId"],
      });
    }
    if (source === "brand_template" && !value.brandTemplateId) {
      ctx.addIssue({
        code: "custom",
        message: "Canva Brand Template ID is required.",
        path: ["brandTemplateId"],
      });
    }
    if (source === "design" && !value.designId) {
      ctx.addIssue({
        code: "custom",
        message: "Canva design ID is required.",
        path: ["designId"],
      });
    }
  });

export async function POST(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const body = await request.json().catch(() => null);
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Validation failed." },
        { status: 400 }
      );
    }

    const {
      resumeId,
      presetId,
      brandTemplateId,
      designId,
      brandTemplateTitle,
      overrides,
    } = parsed.data;
    const source =
      parsed.data.source ||
      (presetId
        ? "preset"
        : brandTemplateId
          ? "brand_template"
          : "design");

    const { resume, error: lookupError } = await getOwnedResume(
      verified.uid,
      resumeId
    );
    if (lookupError) {
      return NextResponse.json(
        { error: "Failed to verify resume ownership." },
        { status: 500 }
      );
    }
    if (!resume) {
      return NextResponse.json(
        { error: "Resume not found." },
        { status: 404 }
      );
    }

    // Duplicate generation prevention while a job is already running for this resume
    const existing = await getCanvaDesign(verified.uid, resumeId);
    if (existing && existing.status === "in_progress") {
      return NextResponse.json(
        {
          error:
            "A Canva design generation job is already in progress for this resume.",
          jobId: existing.jobId,
        },
        { status: 409 }
      );
    }

    let sourceType: "brand_template" | "design";
    let sourceId: string;
    let sourceTitle: string;

    if (source === "preset") {
      const preset = getStarterTemplate(presetId || "");
      if (!preset) {
        return NextResponse.json(
          { error: "Unknown curated Canva template.", code: "template_not_found" },
          { status: 404 }
        );
      }
      if (!preset.configured || !preset.canvaId) {
        return NextResponse.json(
          {
            error:
              "This curated template has not been connected to Canva yet. Ask your Aptivio administrator to publish it.",
            code: "template_not_configured",
          },
          { status: 422 }
        );
      }
      sourceType = preset.kind;
      sourceId = preset.canvaId;
      sourceTitle = preset.title;
    } else if (source === "design") {
      sourceType = "design";
      sourceId = (designId || "").trim();
      sourceTitle = brandTemplateTitle || "Canva design";
    } else {
      sourceType = "brand_template";
      sourceId = (brandTemplateId || "").trim();
      sourceTitle = brandTemplateTitle || "Canva Brand Template";
    }

    const accessToken = await getValidCanvaAccessToken(verified.uid);
    const dataset =
      sourceType === "design"
        ? await getDesignDataset(accessToken, sourceId)
        : await getBrandTemplateDataset(accessToken, sourceId);

    const mapped = mapResumeToCanvaDataset(resume.resume_data, dataset, {
      overrides,
    });

    if (mapped.mappedFields.length === 0) {
      return NextResponse.json(
        {
          error:
            "No resume content could be matched to this template's Autofill fields. Map a field manually or choose another template.",
          missingTemplateFields: mapped.missingTemplateFields,
          mismatchedFieldTypes: mapped.mismatchedFieldTypes,
          unmappedDatasetFields: mapped.unmappedDatasetFields,
          warnings: mapped.warnings,
        },
        { status: 422 }
      );
    }

    const { job } = await createAutofillJob(accessToken, {
      source: sourceType,
      brandTemplateId:
        sourceType === "brand_template" ? sourceId : undefined,
      designId: sourceType === "design" ? sourceId : undefined,
      title: resume.title,
      data: mapped.data,
    });

    // The existing schema stores the source ID in brand_template_id for every
    // autofill source (brand template or design), so no migration is required.
    await saveCanvaDesign({
      firebaseUid: verified.uid,
      resumeId,
      brandTemplateId: sourceId,
      brandTemplateTitle: sourceTitle,
      jobId: job.id,
      status: job.status,
      designId: job.result?.design?.id,
      editUrl: job.result?.design?.urls?.edit_url,
      viewUrl: job.result?.design?.urls?.view_url,
      errorMessage: job.error?.message,
    });

    return NextResponse.json(
      {
        job,
        source,
        sourceId,
        mappedFields: mapped.mappedFields,
        missingTemplateFields: mapped.missingTemplateFields,
        mismatchedFieldTypes: mapped.mismatchedFieldTypes,
        unmappedDatasetFields: mapped.unmappedDatasetFields,
        emptyFields: mapped.emptyFields,
        coverage: mapped.coverage,
        warnings: mapped.warnings,
      },
      { status: 202 }
    );
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    if (error instanceof CanvaConfigError) {
      return NextResponse.json(
        { error: error.message, missingEnvVars: error.missingEnvVars },
        { status: 503 }
      );
    }
    if (error instanceof CanvaStorageError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    if (error instanceof CanvaAuthError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }
    if (error instanceof CanvaApiError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status >= 400 && error.status < 600 ? error.status : 502 }
      );
    }
    return NextResponse.json(
      { error: "Unable to create Canva Autofill job." },
      { status: 500 }
    );
  }
}
