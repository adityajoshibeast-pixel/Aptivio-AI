import { NextRequest, NextResponse } from "next/server";
import {
  AuthVerificationError,
  verifyFirebaseToken,
} from "@/lib/server/verify-firebase-token";
import { getCanvaConfigStatus, isTokenExpired } from "@/lib/canva/auth";
import {
  CanvaStorageError,
  getCanvaConnection,
  getCanvaDesign,
} from "@/lib/canva/store";

export async function GET(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const configStatus = getCanvaConfigStatus();
    const resumeId = request.nextUrl.searchParams.get("resumeId")?.trim() || "";

    const [conn, design] = await Promise.all([
      getCanvaConnection(verified.uid),
      resumeId ? getCanvaDesign(verified.uid, resumeId) : Promise.resolve(null),
    ]);

    return NextResponse.json({
      configured: configStatus.configured,
      missingEnvVars: configStatus.missingEnvVars,
      connected: Boolean(conn),
      tokenExpired: conn ? isTokenExpired(conn.expiresAt) : false,
      connectedAt: conn?.connectedAt ?? null,
      persistenceMode: "supabase",
      design: design
        ? {
            resumeId: design.resumeId,
            brandTemplateId: design.brandTemplateId,
            brandTemplateTitle: design.brandTemplateTitle ?? null,
            jobId: design.jobId,
            status: design.status,
            designId: design.designId ?? null,
            editUrl: design.editUrl ?? null,
            viewUrl: design.viewUrl ?? null,
            exportId: design.exportId ?? null,
            exportStatus: design.exportStatus ?? null,
            exportCompletedAt: design.exportCompletedAt ?? null,
            errorMessage: design.errorMessage ?? null,
            updatedAt: design.updatedAt,
          }
        : null,
    });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    if (error instanceof CanvaStorageError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Unable to load Canva connection status." },
      { status: 500 }
    );
  }
}
