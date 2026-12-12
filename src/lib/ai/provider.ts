export interface AiChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AiChatResult {
  content: string;
  modelName: string | null;
  tokenUsage: Record<string, unknown> | null;
}

export interface AiProvider {
  chat(
    messages: AiChatMessage[],
    signal?: AbortSignal,
    responseFormat?: "json_object"
  ): Promise<AiChatResult>;
  stream(
    messages: AiChatMessage[],
    signal?: AbortSignal
  ): Promise<ReadableStream<Uint8Array>>;
}
