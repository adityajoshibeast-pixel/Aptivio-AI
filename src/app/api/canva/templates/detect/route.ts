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
  createDesignCopy,
  getDesignDataset,
} from "@/lib/canva/client";
import { extractCanvaDesignId } from "@/lib/canva/design-id";
import { mapResumeToCanvaDataset } from "@/lib/canva/field-mapping";
import { CanvaStorageError } from "@/lib/canva/store";
import { getValidCanvaAccessToken } from "@/lib/canva/token-manager";

const bodySchema = z
  .object({
    designUrl: z.string().trim().max(2048).optional(),
    designId: z.string().trim().max(120).optional(),
    resumeId: z.string().uuid("Invalid resume record ID.").optional(),
    copy: z.boolean().optional(),
    overrides: z.record(z.string(), z.string().nullable()).optional(),
  })
  .refine((value) => Boolean(value.designUrl || value.designId), {
    message: "Paste a Canva design link or a design ID.",
    path: ["designUrl"],
  });

/**
 * Detects Autofill data fields on an existing Canva design. This is the
 * "bring your own template" path: a design copied with Canva's "Use template"
 * action, or any design that already contains tagged data fields, can be
 * autofilled with the user's resume without manual re-tagging in Aptivio.
 */
export async function POST(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const body = await request.json().catch(() => null);
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Validation failed." },
        { status: 400 }
      );
    }

    const { designUrl, designId, resumeId, copy, overrides } = parsed.data;
    const sourceDesignId = extractCanvaDesignId(designUrl || designId || "");
    if (!sourceDesignId) {
      return NextResponse.json(
        {
          error:
            "That does not look like a Canva design link or design ID. Open the design in Canva and copy its URL.",
          code: "invalid_design_id",
        },
        { status: 400 }
      );
    }

    let resume = null;
    if (resumeId) {
      const owned = await getOwnedResume(verified.uid, resumeId);
      if (owned.error) {
        return NextResponse.json(
          { error: "Failed to verify resume ownership." },
          { status: 500 }
        );
      }
      if (!owned.resume) {
        return NextResponse.json(
          { error: "Resume not found." },
          { status: 404 }
        );
      }
      resume = owned.resume;
    }

    const accessToken = await getValidCanvaAccessToken(verified.uid);

    let activeDesignId = sourceDesignId;
    let copied = false;
    let copiedDesignTitle: string | null = null;

    if (copy) {
      try {
        const created = await createDesignCopy(accessToken, {
          designId: sourceDesignId,
        });
        activeDesignId = created.design.id;
        copied = true;
        copiedDesignTitle = created.design.title ?? null;
      } catch (error) {
        if (error instanceof CanvaApiError) {
          return NextResponse.json(
            {
              error:
                "Canva could not create an editable copy of that design. Copying a design is a Canva preview capability, so it may be unavailable for this design or account. You can instead open the template in Canva, choose “Use template”, and paste the new design link here.",
              code: "copy_failed",
            },
            { status: error.status >= 400 && error.status < 600 ? error.status : 502 }
          );
        }
        throw error;
      }
    }

    const dataset = await getDesignDataset(accessToken, activeDesignId);
    const datasetFields = Object.entries(dataset.dataset || {}).map(
      ([name, def]) => ({ name, type: def.type })
    );

    if (datasetFields.length === 0) {
      return NextResponse.json(
        {
          error:
            "This Canva design has no Autofill data fields, so it cannot be populated automatically. In Canva, open the template and choose “Use template” to create an editable copy, then paste that design link. Ordinary Canva designs only become autofillable after text is tagged as data fields.",
          code: "no_autofill_fields",
          designId: activeDesignId,
          copied,
          datasetFields,
        },
        { status: 422 }
      );
    }

    const mapping = resume
      ? mapResumeToCanvaDataset(resume.resume_data, dataset, { overrides })
      : null;

    return NextResponse.json({
      designId: activeDesignId,
      sourceDesignId,
      copied,
      title: copiedDesignTitle,
      datasetFields,
      valid: mapping ? mapping.mappedFields.length > 0 : true,
      mappedFields: mapping?.mappedFields ?? [],
      missingTemplateFields: mapping?.missingTemplateFields ?? [],
      mismatchedFieldTypes: mapping?.mismatchedFieldTypes ?? [],
      fieldMap: mapping?.fieldMap ?? {},
      unmappedDatasetFields: mapping?.unmappedDatasetFields ?? [],
      emptyFields: mapping?.emptyFields ?? [],
      coverage: mapping?.coverage ?? 0,
      previewData: mapping?.data ?? {},
      warnings: mapping?.warnings ?? [],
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
      { error: "Unable to inspect that Canva design." },
      { status: 500 }
    );
  }
}
