// The Conversation Relay WebSocket: Twilio sends what the caller said as text,
// we send back what Marta says. Twilio handles speech-to-text, text-to-speech and barge-in.
import { config } from "../config.ts";
import { createConversation, takeTurn, interrupt } from "../ai/conversation.ts";
import { takeAssignment } from "../game/assign.ts";
import { summarize } from "../game/ending.ts";
import { createGameState } from "../game/state.ts";
import { loadRecord, saveRecord } from "../memory/store.ts";
import type { FastifyInstance } from "fastify";
import type { RawData, WebSocket } from "ws";
import type { CallReason, RelayCall, RelayMessage } from "../types.ts";

const WS_OPEN = 1;
const BUSY_LINE =
  "All our lines are busy right now. Please call back in a few minutes.";
let activeCalls = 0;
const FALLBACK_LINE =
  "Hold on... the line went crackly. Say that again, detective?";

function send(ws: WebSocket, message: object): void {
  if (ws.readyState !== WS_OPEN) return;
  ws.send(JSON.stringify(message));
}

// Closing the session makes Twilio call /outro with this summary, so the Chief can wrap up the case.
// A call is closed once: the first reason wins (for example the time cap, then a late hang up).
function sendEnd(ws: WebSocket, call: RelayCall, reason: CallReason): void {
  if (!call.convo || call.summary) return;
  call.summary = summarize(call.convo.game, reason);
  send(ws, { type: "end", handoffData: JSON.stringify(call.summary) });
}

function startCall(
  ws: WebSocket,
  call: RelayCall,
  message: Extract<RelayMessage, { type: "setup" }>,
): void {
  if (activeCalls >= config.maxConcurrentCalls) {
    send(ws, { type: "text", token: BUSY_LINE, last: true });
    ws.close();
    return;
  }
  call.counted = true;
  activeCalls += 1;
  call.phone = message.from || "unknown";
  const story = takeAssignment(message.callSid, call.phone);
  const record = loadRecord(call.phone);
  record.calls += 1;
  saveRecord(call.phone, record);

  call.convo = createConversation(
    createGameState(story),
    story.suspect.opening,
  );

  call.timer = setTimeout(function () {
    sendEnd(ws, call, "timeout");
  }, config.maxCallMs);
  console.log(
    "Call started:",
    message.callSid,
    "case:",
    story.id,
    "calls from this number:",
    record.calls,
  );
}

// Gives Marta's last line time to finish before the line is closed.
function hangUpSoon(ws: WebSocket, call: RelayCall): void {
  setTimeout(function () {
    sendEnd(ws, call, "ended");
  }, config.endDelayMs);
}

async function answer(
  ws: WebSocket,
  call: RelayCall,
  text: string,
): Promise<void> {
  const convo = call.convo;
  if (!convo) return;
  try {
    const result = await takeTurn(convo, text, function (token) {
      send(ws, { type: "text", token, last: false });
    });
    send(ws, { type: "text", token: "", last: true });
    if (result.ended) hangUpSoon(ws, call);
  } catch (err) {
    console.error(
      "Turn failed:",
      err instanceof Error ? err.message : String(err),
    );
    send(ws, { type: "text", token: FALLBACK_LINE, last: true });
  }
}

// Prompts are answered one at a time, in the order the caller spoke them.
function queuePrompt(ws: WebSocket, call: RelayCall, text: string): void {
  if (!call.convo) return;
  console.log("Caller:", text);
  call.queue = call.queue.then(async function () {
    return answer(ws, call, text);
  });
}

function interruptCall(
  call: RelayCall,
  message: Extract<RelayMessage, { type: "interrupt" }>,
): void {
  if (!call.convo) return;
  console.log("Interrupted after:", message.utteranceUntilInterrupt);
  interrupt(call.convo, message.utteranceUntilInterrupt);
}

// The line is gone: write the result into the caller's record (once per call).
function endCall(call: RelayCall): void {
  if (call.timer) clearTimeout(call.timer);
  if (call.counted) {
    call.counted = false;
    activeCalls -= 1;
  }
  const convo = call.convo;
  if (convo && !call.recorded) {
    call.recorded = true;
    const summary = call.summary ?? summarize(convo.game, "ended");
    const record = loadRecord(call.phone);
    record.results.push({
      caseId: summary.caseId,
      outcome: summary.outcome,
      points: summary.points,
      rank: summary.rank,
    });
    saveRecord(call.phone, record);
  }
  console.log("Call ended for", call.phone);
}

function handleMessage(
  ws: WebSocket,
  call: RelayCall,
  message: RelayMessage,
): void {
  switch (message.type) {
    case "setup":
      return startCall(ws, call, message);
    case "prompt":
      return queuePrompt(ws, call, message.voicePrompt);
    case "interrupt":
      return interruptCall(call, message);
    case "error":
      return console.error("ConversationRelay error:", message.description);
  }
}

function parseRelayMessage(raw: RawData): RelayMessage | null {
  const value: unknown = JSON.parse(raw.toString());
  if (typeof value !== "object" || value === null || !("type" in value))
    return null;

  const message = value as Record<string, unknown>;
  switch (message.type) {
    case "setup":
      if (typeof message.callSid !== "string") return null;
      return {
        type: "setup",
        callSid: message.callSid,
        from: typeof message.from === "string" ? message.from : undefined,
      };
    case "prompt":
      return typeof message.voicePrompt === "string"
        ? { type: "prompt", voicePrompt: message.voicePrompt }
        : null;
    case "interrupt":
      return typeof message.utteranceUntilInterrupt === "string"
        ? {
            type: "interrupt",
            utteranceUntilInterrupt: message.utteranceUntilInterrupt,
          }
        : null;
    case "error":
      return typeof message.description === "string"
        ? { type: "error", description: message.description }
        : null;
    default:
      return null;
  }
}

export async function relayRoutes(app: FastifyInstance): Promise<void> {
  app.get("/ws", { websocket: true }, function (ws) {
    const call: RelayCall = {
      phone: "unknown",
      convo: null,
      timer: null,
      queue: Promise.resolve(),
      summary: null,
      counted: false,
      recorded: false,
    };

    ws.on("message", function (raw: RawData) {
      try {
        const message = parseRelayMessage(raw);
        if (message) handleMessage(ws, call, message);
      } catch (err) {
        console.error(
          "Bad message from Twilio:",
          err instanceof Error ? err.message : String(err),
        );
      }
    });
    ws.on("close", function () {
      endCall(call);
    });
  });
}
