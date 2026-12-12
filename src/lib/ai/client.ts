import Groq from "groq-sdk";
import type { AiChatMessage, AiChatResult, AiProvider } from "./provider";

export class GroqProvider implements AiProvider {
  private readonly client: Groq;
  private readonly model: string;

  constructor(apiKey: string, model: string) {
    this.client = new Groq({ apiKey });
    this.model = model;
  }

  async chat(
    messages: AiChatMessage[],
    signal?: AbortSignal,
    responseFormat?: "json_object"
  ): Promise<AiChatResult> {
    try {
      const completion = await this.client.chat.completions.create(
        {
          model: this.model,
          messages,
          temperature: 0.4,
          stream: false,
          ...(responseFormat ? { response_format: { type: responseFormat } } : {}),
        },
        { signal }
      );
      const content = completion.choices[0]?.message?.content?.trim();
      if (!content) {
        throw new Error("The AI provider returned an empty response.");
      }
      return {
        content,
        modelName: completion.model || this.model,
        tokenUsage: completion.usage
          ? (completion.usage as unknown as Record<string, unknown>)
          : null,
      };
    } catch (error) {
      throw new Error(this.readProviderError(error));
    }
  }

  async stream(
    messages: AiChatMessage[],
    signal?: AbortSignal
  ): Promise<ReadableStream<Uint8Array>> {
    try {
      const stream = await this.client.chat.completions.create(
        {
          model: this.model,
          messages,
          temperature: 0.4,
          stream: true,
        },
        { signal }
      );
      const encoder = new TextEncoder();
      return new ReadableStream<Uint8Array>({
        async start(controller) {
          try {
            for await (const chunk of stream) {
              const content = chunk.choices[0]?.delta?.content;
              if (content) {
                controller.enqueue(
                  encoder.encode(
                    `data: ${JSON.stringify({
                      choices: [{ delta: { content } }],
                    })}\n\n`
                  )
                );
              }
            }
            controller.enqueue(encoder.encode("data: [DONE]\n\n"));
            controller.close();
          } catch (error) {
            controller.error(error);
          }
        },
      });
    } catch (error) {
      throw new Error(this.readProviderError(error));
    }
  }

  private readProviderError(error: unknown): string {
    if (error && typeof error === "object") {
      const candidate = error as {
        status?: number;
        code?: string;
      };
      if (candidate.status === 401 || candidate.status === 403) {
        return "The GROQ provider credentials are invalid.";
      }
      if (candidate.status === 429 || candidate.code === "rate_limit_exceeded") {
        return "The GROQ service is busy. Please try again shortly.";
      }
      if (typeof candidate.status === "number") {
        const code = typeof candidate.code === "string" && /^[a-z0-9_-]{1,80}$/i.test(candidate.code)
          ? `, code ${candidate.code}`
          : "";
        return `The GROQ provider request failed (HTTP ${candidate.status}${code}).`;
      }
    }
    if (error instanceof Error && error.name === "AbortError") {
      return "The GROQ request timed out.";
    }
    return "The GROQ provider request failed.";
  }
}

export function getAiProvider(): AiProvider {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured.");
  }
  const model = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
  return new GroqProvider(apiKey, model);
}
