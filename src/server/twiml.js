// Twilio calls this when someone dials the number. We answer with TwiML that
// opens the Conversation Relay WebSocket and sets Marta's opening line and voice.
import { config } from "../config.js";
import { greetingFor } from "../case/greeting.js";
import { loadRecord } from "../memory/store.js";
import { escapeXml } from "./xml.js";

function buildTwiml(wsUrl, greeting) {
  return (
    '<?xml version="1.0" encoding="UTF-8"?><Response><Connect>' +
    '<ConversationRelay url="' + wsUrl + '"' +
    ' welcomeGreeting="' + escapeXml(greeting) + '"' +
    ' ttsProvider="' + config.ttsProvider + '"' +
    ' voice="' + config.ttsVoice + '"' +
    ' language="en-US" />' +
    "</Connect></Response>"
  );
}

export function registerTwiml(app, wsUrl) {
  app.all("/twiml", async function (request, reply) {
    const body = request.body || {};
    const record = loadRecord(body.From || "unknown");
    reply.type("text/xml").send(buildTwiml(wsUrl, greetingFor(record)));
  });
}
