import { NextRequest, NextResponse } from "next/server";
import {
  AuthVerificationError,
  verifyFirebaseToken,
} from "@/lib/server/verify-firebase-token";
import { CanvaAuthError, CanvaConfigError, getCanvaConfigStatus } from "@/lib/canva/auth";
import {
  CanvaApiError,
  getUserCapabilities,
  listBrandTemplates,
} from "@/lib/canva/client";
import {
  CanvaStorageError,
  getCanvaConnection,
} from "@/lib/canva/store";
import {
  getStarterCatalogStatus,
  resolveStarterTemplates,
} from "@/lib/canva/template-catalog";
import { getValidCanvaAccessToken } from "@/lib/canva/token-manager";

export async function GET(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const configStatus = getCanvaConfigStatus();
    const starters = resolveStarterTemplates();
    const catalogStatus = getStarterCatalogStatus();

    const emptyResponse = {
      configured: configStatus.configured,
      missingEnvVars: configStatus.missingEnvVars,
      connected: false,
      capabilities: null as string[] | null,
      catalogStatus,
      starters,
      items: [],
      continuation: null,
      datasetFilter: "non_empty",
      brandTemplatesError: null as string | null,
    };

    if (!configStatus.configured) {
      return NextResponse.json(emptyResponse);
    }

    const connection = await getCanvaConnection(verified.uid);
    if (!connection) {
      return NextResponse.json(emptyResponse);
    }

    const { searchParams } = request.nextUrl;
    const query = searchParams.get("query")?.trim() || undefined;
    const continuation = searchParams.get("continuation")?.trim() || undefined;
    const datasetParam = searchParams.get("dataset")?.trim();
    const dataset =
      datasetParam === "any" || datasetParam === "non_empty"
        ? datasetParam
        : "non_empty";

    let accessToken: string;
    try {
      accessToken = await getValidCanvaAccessToken(verified.uid);
    } catch (error) {
      if (error instanceof CanvaAuthError && error.status === 401) {
        return NextResponse.json({
          ...emptyResponse,
          brandTemplatesError:
            "Your Canva connection expired. Reconnect Canva to browse your templates.",
        });
      }
      throw error;
    }

    const [capabilities, brandTemplates] = await Promise.all([
      getUserCapabilities(accessToken)
        .then((result) => result.capabilities || [])
        .catch(() => null),
      listBrandTemplates(accessToken, {
        query,
        continuation,
        dataset,
      })
        .then((result) => ({ result, error: null as string | null }))
        .catch((error: unknown) => ({
          result: { items: [], continuation: undefined },
          error:
            error instanceof CanvaApiError
              ? error.message
              : "Unable to list Canva Brand Templates.",
        })),
    ]);

    return NextResponse.json({
      configured: true,
      missingEnvVars: [],
      connected: true,
      capabilities,
      catalogStatus,
      starters,
      items: (brandTemplates.result.items || []).map((item) => ({
        id: item.id,
        title: item.title || "Untitled Template",
        thumbnail: item.thumbnail?.url
          ? {
              url: item.thumbnail.url,
              width: item.thumbnail.width ?? null,
              height: item.thumbnail.height ?? null,
            }
          : null,
        viewUrl: item.view_url ?? null,
        designTypes: item.design_types ?? [],
        updatedAt: item.updated_at ?? null,
      })),
      continuation: brandTemplates.result.continuation ?? null,
      datasetFilter: dataset,
      brandTemplatesError: brandTemplates.error,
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
      { error: "Unable to load Canva templates." },
      { status: 500 }
    );
  }
}
