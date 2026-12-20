// Twilio calls this when someone dials the number. We answer with TwiML that
// opens the Conversation Relay WebSocket and sets Marta's opening line and voice.
import { config } from "../config.ts";
import { briefingFor } from "../case/briefing.ts";
import { greetingFor } from "../case/greeting.ts";
import { loadRecord } from "../memory/store.ts";
import { escapeXml } from "./xml.ts";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";

interface TwilioRequestBody {
  From?: string;
}

function buildTwiml(host: string, greeting: string, briefing: string): string {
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
    escapeXml(greeting) +
    '"' +
    ' ttsProvider="' +
    config.ttsProvider +
    '"' +
    ' voice="' +
    config.ttsVoice +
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
      const record = loadRecord(body.From || "unknown");
      reply
        .type("text/xml")
        .send(buildTwiml(host, greetingFor(record), briefingFor(record)));
    },
  );
}
