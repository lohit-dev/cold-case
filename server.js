import Fastify from "fastify";
import fastifyWs from "@fastify/websocket";
import fastifyFormBody from "@fastify/formbody";
import { createSession, takeTurn, interruptSession } from "./brain.js";
import { greetingFor } from "./case.js";
import { loadRecord, saveRecord, toRecord } from "./memory.js";

const PORT = process.env.PORT || 8080;
const DOMAIN = process.env.NGROK_URL;
if (!DOMAIN)
  throw new Error("NGROK_URL is not set (your public host, without https://)");

const WS_URL = "wss://" + DOMAIN + "/ws";
const TTS_PROVIDER = process.env.TTS_PROVIDER || "ElevenLabs";
const TTS_VOICE = process.env.TTS_VOICE || "FGY2WhTYpPnrIDTdsKH5";
const MAX_CALL_MS = Number(process.env.MAX_CALL_MS || 360000); // hard cap per call, protects your credits
const END_DELAY_MS = Number(process.env.END_DELAY_MS || 4000); // lets the last line finish before hanging up
const FALLBACK_LINE =
  "Hold on... the line went crackly. Say that again, detective?";

function escapeXml(text) {
  return text
    .split("&")
    .join("&amp;")
    .split("<")
    .join("&lt;")
    .split(">")
    .join("&gt;")
    .split('"')
    .join("&quot;");
}

function send(ws, message) {
  ws.send(JSON.stringify(message));
}

async function handlePrompt(ws, session, phone, text) {
  try {
    const result = await takeTurn(session, text, function (token) {
      send(ws, { type: "text", token: token, last: false });
    });
    send(ws, { type: "text", token: "", last: true });
    saveRecord(phone, toRecord(session));
    if (!result.ended) return;
    setTimeout(function () {
      send(ws, { type: "end" });
    }, END_DELAY_MS);
  } catch (err) {
    console.error("Turn failed:", err.message);
    send(ws, { type: "text", token: FALLBACK_LINE, last: true });
  }
}

const fastify = Fastify();
fastify.register(fastifyFormBody);
fastify.register(fastifyWs);

fastify.get("/health", async function () {
  return { ok: true };
});

fastify.all("/twiml", async function (request, reply) {
  const body = request.body || {};
  const record = loadRecord(body.From || "unknown");
  const greeting = escapeXml(greetingFor(record));
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?><Response><Connect>' +
    '<ConversationRelay url="' +
    WS_URL +
    '"' +
    ' welcomeGreeting="' +
    greeting +
    '"' +
    ' ttsProvider="' +
    TTS_PROVIDER +
    '"' +
    ' voice="' +
    TTS_VOICE +
    '"' +
    ' language="en-US" />' +
    "</Connect></Response>";
  reply.type("text/xml").send(xml);
});

fastify.register(async function (app) {
  app.get("/ws", { websocket: true }, function (ws) {
    let session = null;
    let phone = "unknown";
    let timer = null;

    ws.on("message", function (raw) {
      const message = JSON.parse(raw);

      switch (message.type) {
        case "setup": {
          phone = message.from || "unknown";
          const record = loadRecord(phone);
          record.calls += 1;
          session = createSession(record);
          saveRecord(phone, toRecord(session));
          timer = setTimeout(function () {
            send(ws, { type: "end" });
          }, MAX_CALL_MS);
          console.log(
            "Call started:",
            message.callSid,
            "calls from this number:",
            record.calls,
          );
          break;
        }
        case "prompt": {
          if (!session) return;
          console.log("Caller:", message.voicePrompt);
          session.queue = session.queue.then(function () {
            return handlePrompt(ws, session, phone, message.voicePrompt);
          });
          break;
        }
        case "interrupt": {
          if (!session) return;
          console.log("Interrupted after:", message.utteranceUntilInterrupt);
          interruptSession(session, message.utteranceUntilInterrupt);
          break;
        }
        case "error": {
          console.error("ConversationRelay error:", message.description);
          break;
        }
        default:
          console.warn("Unknown message type:", message.type);
      }
    });

    ws.on("close", function () {
      if (timer) clearTimeout(timer);
      if (session) saveRecord(phone, toRecord(session));
      console.log("Call ended for", phone);
    });
  });
});

fastify.listen({ port: PORT, host: "0.0.0.0" }).then(function () {
  console.log("Server on port " + PORT + ", Twilio connects to " + WS_URL);
});
