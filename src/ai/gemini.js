// Thin wrapper around the Gemini streaming API.
import { GoogleGenAI } from "@google/genai";
import { config } from "../config.js";
import { TOOL_DECLARATIONS } from "./declarations.js";

let client = null;

function getClient() {
  if (!client) client = new GoogleGenAI({ apiKey: config.googleApiKey });
  return client;
}

function collect(reply, part, onText) {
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
export async function streamReply({ history, systemPrompt, isCancelled, onText }) {
  const stream = await getClient().models.generateContentStream({
    model: config.model,
    contents: history,
    config: { systemInstruction: systemPrompt, tools: TOOL_DECLARATIONS },
  });

  const reply = { parts: [], calls: [], text: "", cancelled: false };
  for await (const chunk of stream) {
    if (isCancelled()) {
      reply.cancelled = true;
      return reply;
    }
    const parts = chunk.candidates?.[0]?.content?.parts ?? [];
    for (const part of parts) collect(reply, part, onText);
  }
  return reply;
}
