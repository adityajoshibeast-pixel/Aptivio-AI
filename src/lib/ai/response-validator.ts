export function validateAssistantResponse(content: string): string {
  const cleaned = content.trim();
  if (!cleaned) {
    throw new Error("The assistant returned an empty response.");
  }
  if (cleaned.length > 20000) {
    return cleaned.slice(0, 20000);
  }
  return cleaned;
}
