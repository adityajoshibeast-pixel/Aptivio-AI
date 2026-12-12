function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

export function sanitizeExternalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const withLineBreaks = value
    .replace(/<\s*(script|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, " ")
    .replace(/<\s*br\s*\/?\s*>/gi, "\n")
    .replace(/<\s*\/?(p|div|li|h1|h2|h3|h4|h5|h6)\s*[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, " ");
  const text = decodeHtmlEntities(withLineBreaks)
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
  return text ? text.slice(0, 20_000) : null;
}
