const DESIGN_ID_PATTERN = /^[A-Za-z0-9_-]{1,50}$/;

/**
 * Accepts a raw Canva design ID or an editor/view/share URL and returns the ID.
 * Returns null when the input does not contain a valid Canva design ID.
 */
export function extractCanvaDesignId(input: string): string | null {
  const value = input.trim();
  if (!value) return null;

  if (DESIGN_ID_PATTERN.test(value)) return value;

  const pathMatch = value.match(
    /\/(?:design|brand-template|brand-templates)\/([A-Za-z0-9_-]{1,50})(?:[/?#]|$)/
  );
  if (pathMatch?.[1]) return pathMatch[1];

  // Query forms such as ?designId=DAF... or ?design=DAF...
  try {
    const url = new URL(value);
    const queryId =
      url.searchParams.get("designId") || url.searchParams.get("design");
    if (queryId && DESIGN_ID_PATTERN.test(queryId)) return queryId;
  } catch {
    // Not a URL; fall through.
  }

  return null;
}

export function isCanvaDesignId(value: string): boolean {
  return DESIGN_ID_PATTERN.test(value.trim());
}
