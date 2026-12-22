// Twilio calls this when someone dials the number. We answer with TwiML that
// opens the Conversation Relay WebSocket and sets the suspect's opening line and voice.
import { config } from "../config.ts";
import { briefingFor } from "../case/briefing.ts";
import { getStories } from "../case/library.ts";
import { assignForCall } from "../game/assign.ts";
import { loadRecord, solvedCount } from "../memory/store.ts";
import { escapeXml } from "./xml.ts";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Story } from "../types.ts";

interface TwilioRequestBody {
  From?: string;
  CallSid?: string;
}

function buildTwiml(host: string, story: Story, briefing: string): string {
  return (
    '<?xml version="1.0" encoding="UTF-8"?><Response>' +
    '<Say voice="' +
    config.narratorVoice +
    '" language="en-US">' +
    escapeXml(briefing) +
    "</Say>" +
    '<Connect action="https://' +
    host +
    '/outro">' +
    '<ConversationRelay url="wss://' +
    host +
    '/ws"' +
    ' welcomeGreeting="' +
    escapeXml(story.suspect.opening) +
    '"' +
    ' ttsProvider="' +
    config.ttsProvider +
    '"' +
    ' voice="' +
    escapeXml(story.suspect.voice ?? config.ttsVoice) +
    '"' +
    ' language="en-US" />' +
    "</Connect></Response>"
  );
}

export function registerTwiml(app: FastifyInstance, host: string): void {
  app.all(
    "/twiml",
    async function (
      request: FastifyRequest<{ Body: TwilioRequestBody }>,
      reply: FastifyReply,
    ) {
      const body = request.body || {};
      const phone = body.From || "unknown";
      const record = loadRecord(phone);
      const story = assignForCall(body.CallSid, phone);
      const briefing = briefingFor(
        story,
        record,
        solvedCount(record),
        getStories().length,
      );
      reply.type("text/xml").send(buildTwiml(host, story, briefing));
    },
  );
}
