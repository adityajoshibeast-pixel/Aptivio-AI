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
  getBrandTemplateDataset,
  getDesignDataset,
} from "@/lib/canva/client";
import { mapResumeToCanvaDataset } from "@/lib/canva/field-mapping";
import { CanvaStorageError } from "@/lib/canva/store";
import { getValidCanvaAccessToken } from "@/lib/canva/token-manager";

const bodySchema = z.object({
  resumeId: z.string().uuid("Invalid resume record ID."),
  source: z.enum(["brand_template", "design"]).optional(),
  overrides: z
    .record(z.string(), z.string().nullable())
    .optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ templateId: string }> }
) {
  try {
    const verified = await verifyFirebaseToken(request);
    const { templateId } = await context.params;
    const trimmedTemplateId = templateId?.trim() || "";
    if (!trimmedTemplateId) {
      return NextResponse.json(
        { error: "Template ID is required." },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Validation failed." },
        { status: 400 }
      );
    }

    const { resume, error: lookupError } = await getOwnedResume(
      verified.uid,
      parsed.data.resumeId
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

    const source = parsed.data.source === "design" ? "design" : "brand_template";
    const accessToken = await getValidCanvaAccessToken(verified.uid);
    const dataset =
      source === "design"
        ? await getDesignDataset(accessToken, trimmedTemplateId)
        : await getBrandTemplateDataset(accessToken, trimmedTemplateId);

    const mapped = mapResumeToCanvaDataset(resume.resume_data, dataset, {
      overrides: parsed.data.overrides,
    });
    const datasetFields = Object.entries(dataset.dataset || {}).map(
      ([name, def]) => ({ name, type: def.type })
    );
    const valid = mapped.mappedFields.length > 0;

    return NextResponse.json({
      brandTemplateId: trimmedTemplateId,
      templateId: trimmedTemplateId,
      source,
      valid,
      mappedFields: mapped.mappedFields,
      missingTemplateFields: mapped.missingTemplateFields,
      mismatchedFieldTypes: mapped.mismatchedFieldTypes,
      datasetFields,
      fieldMap: mapped.fieldMap,
      unmappedDatasetFields: mapped.unmappedDatasetFields,
      emptyFields: mapped.emptyFields,
      coverage: mapped.coverage,
      previewData: mapped.data,
      warnings: mapped.warnings,
    });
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
      { error: "Unable to validate Canva template fields." },
      { status: 500 }
    );
  }
}
