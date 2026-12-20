// The Conversation Relay WebSocket: Twilio sends what the caller said as text,
// we send back what Marta says. Twilio handles speech-to-text, text-to-speech and barge-in.
import { config } from "../config.js";
import { createConversation, takeTurn, interrupt } from "../ai/conversation.js";
import { greetingFor } from "../case/greeting.js";
import { createGameState } from "../game/state.js";
import { loadRecord, saveRecord, recordFromGame } from "../memory/store.js";

const WS_OPEN = 1;
const FALLBACK_LINE = "Hold on... the line went crackly. Say that again, detective?";

function send(ws, message) {
  if (ws.readyState !== WS_OPEN) return;
  ws.send(JSON.stringify(message));
}

function startCall(ws, call, message) {
  call.phone = message.from || "unknown";
  const record = loadRecord(call.phone);
  const openingLine = greetingFor(record);

  record.calls += 1;
  call.convo = createConversation(createGameState(record), openingLine);
  saveRecord(call.phone, recordFromGame(call.convo.game));

  call.timer = setTimeout(function () {
    send(ws, { type: "end" });
  }, config.maxCallMs);
  console.log("Call started:", message.callSid, "calls from this number:", record.calls);
}

// Gives Marta's last line time to finish before the line is closed.
function hangUpSoon(ws) {
  setTimeout(function () {
    send(ws, { type: "end" });
  }, config.endDelayMs);
}

async function answer(ws, call, text) {
  try {
    const result = await takeTurn(call.convo, text, function (token) {
      send(ws, { type: "text", token, last: false });
    });
    send(ws, { type: "text", token: "", last: true });
    saveRecord(call.phone, recordFromGame(call.convo.game));
    if (result.ended) hangUpSoon(ws);
  } catch (err) {
    console.error("Turn failed:", err.message);
    send(ws, { type: "text", token: FALLBACK_LINE, last: true });
  }
}

// Prompts are answered one at a time, in the order the caller spoke them.
function queuePrompt(ws, call, text) {
  if (!call.convo) return;
  console.log("Caller:", text);
  call.queue = call.queue.then(function () {
    return answer(ws, call, text);
  });
}

function interruptCall(call, message) {
  if (!call.convo) return;
  console.log("Interrupted after:", message.utteranceUntilInterrupt);
  interrupt(call.convo, message.utteranceUntilInterrupt);
}

function endCall(call) {
  if (call.timer) clearTimeout(call.timer);
  if (call.convo) saveRecord(call.phone, recordFromGame(call.convo.game));
  console.log("Call ended for", call.phone);
}

function handleMessage(ws, call, message) {
  switch (message.type) {
    case "setup":
      return startCall(ws, call, message);
    case "prompt":
      return queuePrompt(ws, call, message.voicePrompt);
    case "interrupt":
      return interruptCall(call, message);
    case "error":
      return console.error("ConversationRelay error:", message.description);
    default:
      return console.warn("Unknown message type:", message.type);
  }
}

export async function relayRoutes(app) {
  app.get("/ws", { websocket: true }, function (ws) {
    const call = { phone: "unknown", convo: null, timer: null, queue: Promise.resolve() };

    ws.on("message", function (raw) {
      try {
        handleMessage(ws, call, JSON.parse(raw));
      } catch (err) {
        console.error("Bad message from Twilio:", err.message);
      }
    });
    ws.on("close", function () {
      endCall(call);
    });
  });
}
