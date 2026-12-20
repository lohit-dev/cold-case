// The brain: Gemini conversation loop, tools, and the game state that decides what Marta may reveal.
import { GoogleGenAI, Type } from "@google/genai";
import { CLUES, buildSystemPrompt } from "./case.js";

const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const MAX_ROUNDS = 4;
const MAX_ABUSE = 3;

let client = null;

function getClient() {
  if (client) return client;
  if (!process.env.GOOGLE_API_KEY) throw new Error("GOOGLE_API_KEY is not set");
  client = new GoogleGenAI({ apiKey: process.env.GOOGLE_API_KEY });
  return client;
}

const TOOLS = [
  {
    functionDeclarations: [
      {
        name: "present_evidence",
        description:
          "Call this when the caller clearly states they HAVE one specific piece of evidence. Not for guesses or questions.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            clue_id: {
              type: Type.STRING,
              enum: Object.keys(CLUES),
              description:
                "camera = harbor camera footage of the yellow umbrella. ledger = the duplicate ledger showing the withdrawals. phone_log = phone records of her call to Daniel Crane.",
            },
          },
          required: ["clue_id"],
        },
      },
      {
        name: "caller_was_abusive",
        description:
          "Call this when the caller insults, swears at or threatens Marta.",
      },
      {
        name: "end_call",
        description: "Hang up. Say your final line first, then call this.",
      },
    ],
  },
];

export function stageFor(evidence) {
  return Math.min(4, 1 + evidence.length);
}

export function createSession(record) {
  return {
    state: {
      stage: stageFor(record.evidence),
      evidence: record.evidence.slice(),
      abuse: 0,
      solved: record.solved,
      calls: record.calls,
    },
    history: [],
    turn: 0,
    cut: "",
    ended: false,
    queue: Promise.resolve(),
  };
}

// Tools change the game state in code. The model only gets back a note on how Marta reacts.
export function applyTool(state, name, args) {
  if (name === "present_evidence") return presentEvidence(state, args);
  if (name === "caller_was_abusive") return reportAbuse(state);
  if (name === "end_call") return { output: "The call is ending.", end: true };
  return { output: "Unknown tool.", end: false };
}

function presentEvidence(state, args) {
  const id = args && args.clue_id;
  const clue = CLUES[id];
  if (!clue) return { output: "Marta knows of no such evidence.", end: false };
  if (state.evidence.includes(id)) {
    return {
      output:
        "The caller already showed you this. Snap at them for repeating themselves.",
      end: false,
    };
  }
  state.evidence.push(id);
  state.stage = stageFor(state.evidence);
  if (state.stage === 4) state.solved = true;
  return { output: clue.reaction, end: false };
}

function reportAbuse(state) {
  state.abuse += 1;
  if (state.abuse < MAX_ABUSE) {
    return {
      output: "Warn the caller coldly that you will hang up if this continues.",
      end: false,
    };
  }
  return {
    output: "You have had enough. Say one cold goodbye, then call end_call.",
    end: false,
  };
}

async function runModel(session, myTurn, onToken) {
  const stream = await getClient().models.generateContentStream({
    model: MODEL,
    contents: session.history,
    config: {
      systemInstruction: buildSystemPrompt(session.state),
      tools: TOOLS,
    },
  });

  const parts = [];
  const calls = [];
  let text = "";

  for await (const chunk of stream) {
    if (session.turn !== myTurn) return { parts, calls, text, cancelled: true };
    const chunkParts = chunk.candidates?.[0]?.content?.parts ?? [];
    for (const part of chunkParts) {
      parts.push(part);
      if (part.functionCall) calls.push(part.functionCall);
      if (part.text && !part.thought) {
        text += part.text;
        onToken(part.text);
      }
    }
  }
  return { parts, calls, text, cancelled: false };
}

// One caller utterance in, spoken tokens out through onToken.
export async function takeTurn(session, userText, onToken) {
  session.turn += 1;
  const myTurn = session.turn;
  session.cut = "";
  session.history.push({ role: "user", parts: [{ text: userText }] });

  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    const result = await runModel(session, myTurn, onToken);

    if (result.cancelled) {
      saveSpoken(session, result.text);
      return { ended: false };
    }
    if (result.parts.length === 0) break;

    session.history.push({ role: "model", parts: result.parts });
    if (result.calls.length === 0) break;

    const responseParts = [];
    for (const call of result.calls) {
      const outcome = applyTool(session.state, call.name, call.args);
      if (outcome.end) session.ended = true;
      responseParts.push({
        functionResponse: {
          id: call.id,
          name: call.name,
          response: { output: outcome.output },
        },
      });
    }
    session.history.push({ role: "user", parts: responseParts });
    if (session.ended) break;
  }
  return { ended: session.ended };
}

// The caller talked over Marta. Cancel the running turn and remember only what she got to say.
export function interruptSession(session, utteranceUntilInterrupt) {
  session.cut = utteranceUntilInterrupt || "";
  session.turn += 1;
}

function saveSpoken(session, partial) {
  let spoken = partial;
  if (session.cut) {
    const at = partial.indexOf(session.cut);
    if (at !== -1) spoken = partial.slice(0, at + session.cut.length);
  }
  session.cut = "";
  if (!spoken) return;
  session.history.push({ role: "model", parts: [{ text: spoken }] });
}
