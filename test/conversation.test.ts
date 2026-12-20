import { test, expect, mock } from "bun:test";
import type { FunctionCall, Part } from "@google/genai";
import type { ModelReply } from "../src/types.ts";
import { createGameState } from "../src/game/state.ts";

// A scripted stand-in for Gemini, so the whole loop can be tested without network or a key.
interface ScriptStep {
  text?: string;
  call?: FunctionCall;
}

let script: ScriptStep[] = [];
let beforeCancelCheck: (() => Promise<void>) | null = null;

mock.module("../src/ai/gemini.ts", function () {
  return {
    streamReply: async function ({
      isCancelled,
      onText,
    }: {
      isCancelled: () => boolean;
      onText: (text: string) => void;
    }): Promise<ModelReply> {
      const step = script.shift() ?? {};
      const reply: ModelReply = {
        parts: [],
        calls: [],
        text: "",
        cancelled: false,
      };
      if (step.text) {
        onText(step.text);
        reply.text = step.text;
        reply.parts.push({ text: step.text } satisfies Part);
      }
      if (beforeCancelCheck) await beforeCancelCheck();
      if (isCancelled()) {
        reply.cancelled = true;
        return reply;
      }
      if (step.call) {
        reply.calls.push(step.call);
        reply.parts.push({ functionCall: step.call } satisfies Part);
      }
      return reply;
    },
  };
});

const { createConversation, takeTurn, interrupt } =
  await import("../src/ai/conversation.ts");

function freshConversation() {
  const game = createGameState({ calls: 1, evidence: [], solved: false });
  return createConversation(game, "Who is this?");
}

test("a tool call updates the game, then she speaks again", async function () {
  script = [
    {
      text: "Hm.",
      call: { id: "1", name: "present_evidence", args: { clue_id: "camera" } },
    },
    { text: "That was only a minute, detective." },
  ];
  beforeCancelCheck = null;
  const convo = freshConversation();
  const spoken: string[] = [];

  const result = await takeTurn(
    convo,
    "I have the harbor camera footage",
    function (t) {
      spoken.push(t);
    },
  );

  expect(convo.game.stage).toBe(2);
  expect(spoken).toEqual(["Hm.", "That was only a minute, detective."]);
  expect(result.ended).toBe(false);
  expect(
    convo.history.map(function (m) {
      return m.role;
    }),
  ).toEqual(["user", "model", "user", "model"]);
  expect(convo.history[2]?.parts?.[0]?.functionResponse?.name).toBe(
    "present_evidence",
  );
});

test("end_call ends the conversation", async function () {
  script = [
    { text: "Goodnight.", call: { id: "2", name: "end_call", args: {} } },
  ];
  beforeCancelCheck = null;
  const convo = freshConversation();

  const result = await takeTurn(convo, "That is all, thanks", function () {});

  expect(result.ended).toBe(true);
  expect(script.length).toBe(0);
});

test("an interruption keeps only the words she got to say", async function () {
  script = [{ text: "Well, I was home all evening, detective." }];
  const convo = freshConversation();
  beforeCancelCheck = async function () {
    interrupt(convo, "Well, I was home");
  };

  const result = await takeTurn(convo, "Where were you?", function () {});

  expect(result.ended).toBe(false);
  const last = convo.history[convo.history.length - 1];
  expect(last.role).toBe("model");
  expect(last.parts?.[0]?.text).toBe("Well, I was home");
  beforeCancelCheck = null;
});

test("after she breaks, the next question is the last one", async function () {
  const game = createGameState({
    calls: 1,
    evidence: ["camera", "ledger"],
    solved: false,
  });
  const convo = createConversation(game, "Who is this?");
  beforeCancelCheck = null;

  script = [
    {
      text: "Hm.",
      call: {
        id: "9",
        name: "present_evidence",
        args: { clue_id: "phone_log" },
      },
    },
    { text: "Daniel pushed him. I saw it." },
  ];
  const confession = await takeTurn(
    convo,
    "I have your phone records",
    function () {},
  );
  expect(confession.ended).toBe(false);
  expect(convo.game.stage).toBe(4);

  script = [{ text: "Daniel Crane. Now leave me alone." }];
  const followUp = await takeTurn(convo, "Who killed him?", function () {});
  expect(followUp.ended).toBe(true);
  expect(convo.game.turns).toBe(2);
});
