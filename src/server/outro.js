// When the Conversation Relay session ends, Twilio asks us what to do next.
// The Chief wraps up the case in the narrator voice, then the line hangs up.
import { config } from "../config.js";
import { OUTCOMES, RANKS, outroFor } from "../case/outro.js";
import { escapeXml } from "./xml.js";

// HandoffData is our own summary echoed back, but /outro is a public URL, so only trust known values.
export function parseSummary(handoffData) {
  try {
    const raw = JSON.parse(handoffData);
    if (!OUTCOMES.includes(raw.outcome)) return null;
    return {
      outcome: raw.outcome,
      points: Number(raw.points) || 0,
      turns: Number(raw.turns) || 0,
      files: Number(raw.files) || 0,
      rank: RANKS.includes(raw.rank) ? raw.rank : RANKS[0],
    };
  } catch (err) {
    return null;
  }
}

export function buildOutroTwiml(summary) {
  if (!summary) return '<?xml version="1.0" encoding="UTF-8"?><Response><Hangup/></Response>';
  return (
    '<?xml version="1.0" encoding="UTF-8"?><Response>' +
    '<Say voice="' + config.narratorVoice + '" language="en-US">' + escapeXml(outroFor(summary)) + "</Say>" +
    "<Hangup/></Response>"
  );
}

export function registerOutro(app) {
  app.all("/outro", async function (request, reply) {
    const body = request.body || {};
    reply.type("text/xml").send(buildOutroTwiml(parseSummary(body.HandoffData)));
  });
}
