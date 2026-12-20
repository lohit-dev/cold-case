// When the Conversation Relay session ends, Twilio asks us what to do next.
// The Chief wraps up the case in the narrator voice, then the line hangs up.
import { config } from "../config.ts";
import { OUTCOMES, RANKS, outroFor } from "../case/outro.ts";
import { escapeXml } from "./xml.ts";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { GameSummary, Outcome, Rank } from "../types.ts";

interface TwilioOutroBody {
  HandoffData?: string;
}

function isOutcome(value: unknown): value is Outcome {
  return typeof value === "string" && OUTCOMES.includes(value as Outcome);
}

function isRank(value: unknown): value is Rank {
  return typeof value === "string" && RANKS.includes(value as Rank);
}

// HandoffData is our own summary echoed back, but /outro is a public URL, so only trust known values.
export function parseSummary(
  handoffData: string | undefined,
): GameSummary | null {
  try {
    if (!handoffData) return null;
    const raw: unknown = JSON.parse(handoffData);
    if (typeof raw !== "object" || raw === null || !("outcome" in raw))
      return null;
    if (!isOutcome(raw.outcome)) return null;
    const rank = "rank" in raw ? raw.rank : undefined;
    return {
      outcome: raw.outcome,
      points: Number("points" in raw ? raw.points : 0) || 0,
      turns: Number("turns" in raw ? raw.turns : 0) || 0,
      files: Number("files" in raw ? raw.files : 0) || 0,
      rank: isRank(rank) ? rank : RANKS[0],
    };
  } catch {
    return null;
  }
}

export function buildOutroTwiml(summary: GameSummary | null): string {
  if (!summary)
    return '<?xml version="1.0" encoding="UTF-8"?><Response><Hangup/></Response>';
  return (
    '<?xml version="1.0" encoding="UTF-8"?><Response>' +
    '<Say voice="' +
    config.narratorVoice +
    '" language="en-US">' +
    escapeXml(outroFor(summary)) +
    "</Say>" +
    "<Hangup/></Response>"
  );
}

export function registerOutro(app: FastifyInstance): void {
  app.all(
    "/outro",
    async function (
      request: FastifyRequest<{ Body: TwilioOutroBody }>,
      reply: FastifyReply,
    ) {
      const body = request.body || {};
      reply
        .type("text/xml")
        .send(buildOutroTwiml(parseSummary(body.HandoffData)));
    },
  );
}
