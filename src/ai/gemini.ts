// Thin wrapper around the Gemini streaming API.
import { GoogleGenAI, type FunctionCall, type Part } from "@google/genai";
import { config } from "../config.ts";
import { toolsFor } from "./declarations.ts";
import type { ModelReply, StreamReplyOptions } from "../types.ts";

let client: GoogleGenAI | null = null;

function getClient() {
  if (!client) client = new GoogleGenAI({ apiKey: config.googleApiKey });
  return client;
}

function collect(
  reply: ModelReply,
  part: Part,
  onText: (text: string) => void,
): void {
  reply.parts.push(part);
  if (part.functionCall) reply.calls.push(part.functionCall);
  if (!part.text || part.thought) return;
  reply.text += part.text;
  onText(part.text);
}

// Streams one model reply. Spoken text goes to onText as it arrives.
// Stops early if isCancelled() turns true (the caller interrupted).
// Returns the raw parts (kept so Gemini gets its own tool calls back unchanged),
// the tool calls, and the spoken text.
export async function streamReply({
  history,
  systemPrompt,
  story,
  isCancelled,
  onText,
}: StreamReplyOptions): Promise<ModelReply> {
  const startedAt = Date.now();
  const budget = config.thinkingBudget;
  const stream = await getClient().models.generateContentStream({
    model: config.model,
    contents: history,
    config: {
      systemInstruction: systemPrompt,
      tools: toolsFor(story),
      ...(budget === undefined
        ? {}
        : { thinkingConfig: { thinkingBudget: budget } }),
    },
  });

  const reply: ModelReply = {
    parts: [],
    calls: [],
    text: "",
    cancelled: false,
  };
  let firstToken = false;
  for await (const chunk of stream) {
    if (isCancelled()) {
      reply.cancelled = true;
      return reply;
    }
    const parts = chunk.candidates?.[0]?.content?.parts ?? [];
    for (const part of parts) {
      if (!firstToken && part.text && !part.thought) {
        firstToken = true;
        console.log("First words after", Date.now() - startedAt, "ms");
      }
      collect(reply, part, onText);
    }
  }
  return reply;
}
