// Twilio calls this when someone dials the number. We answer with TwiML that
// opens the Conversation Relay WebSocket and sets Marta's opening line and voice.
import { config } from "../config.js";
import { briefingFor } from "../case/briefing.js";
import { greetingFor } from "../case/greeting.js";
import { loadRecord } from "../memory/store.js";
import { escapeXml } from "./xml.js";

function buildTwiml(host, greeting, briefing) {
  return (
    '<?xml version="1.0" encoding="UTF-8"?><Response>' +
    '<Say voice="' + config.narratorVoice + '" language="en-US">' + escapeXml(briefing) + "</Say>" +
    '<Connect action="https://' + host + '/outro">' +
    '<ConversationRelay url="wss://' + host + '/ws"' +
    ' welcomeGreeting="' + escapeXml(greeting) + '"' +
    ' ttsProvider="' + config.ttsProvider + '"' +
    ' voice="' + config.ttsVoice + '"' +
    ' language="en-US" />' +
    "</Connect></Response>"
  );
}

export function registerTwiml(app, host) {
  app.all("/twiml", async function (request, reply) {
    const body = request.body || {};
    const record = loadRecord(body.From || "unknown");
    reply.type("text/xml").send(buildTwiml(host, greetingFor(record), briefingFor(record)));
  });
}
