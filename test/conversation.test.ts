import { test, expect, mock } from "bun:test";
import type { FunctionCall, Part } from "@google/genai";
import type { ModelReply } from "../src/types.ts";
import { createGameState } from "../src/game/state.ts";
import { clueIds, stories, story } from "./helpers.ts";

// A scripted stand-in for Gemini, so the whole loop can be tested without network or a key.
interface ScriptStep {
  text?: string;
  call?: FunctionCall;
}

let script: ScriptStep[] = [];
let beforeCancelCheck: (() => Promise<void>) | null = null;
const prompts: string[] = [];

mock.module("../src/ai/gemini.ts", function () {
  return {
    streamReply: async function ({
      systemPrompt,
      isCancelled,
      onText,
    }: {
      systemPrompt: string;
      isCancelled: () => boolean;
      onText: (text: string) => void;
    }): Promise<ModelReply> {
      prompts.push(systemPrompt);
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

const { createConversation, takeTurn, interrupt, GOODBYE_LINE, REPEAT_LINE } =
  await import("../src/ai/conversation.ts");

const pier = story("pier-nine");

function freshConversation() {
  prompts.length = 0;
  beforeCancelCheck = null;
  return createConversation(createGameState(pier), "Who is this?");
}

test("a tool call updates the game, then she speaks again", async function () {
  script = [
    {
      text: "Hm.",
      call: { id: "1", name: "present_evidence", args: { clue_id: "camera" } },
    },
    { text: "That was only a minute, detective." },
  ];
  const convo = freshConversation();
  const spoken: string[] = [];

  const result = await takeTurn(
    convo,
    "I have the camera footage",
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
});

test("end_call ends the conversation", async function () {
  script = [
    { text: "Goodnight.", call: { id: "2", name: "end_call", args: {} } },
  ];
  const convo = freshConversation();
  const result = await takeTurn(convo, "That is all", function () {});
  expect(result.ended).toBe(true);
});

test("hanging up with nothing said still gets a goodbye", async function () {
  script = [{ call: { id: "3", name: "end_call", args: {} } }];
  const convo = freshConversation();
  const spoken: string[] = [];
  const result = await takeTurn(convo, "Bye", function (t) {
    spoken.push(t);
  });
  expect(result.ended).toBe(true);
  expect(spoken.join("")).toBe(GOODBYE_LINE);
});

test("an empty reply never leaves the line silent", async function () {
  script = [{}];
  const convo = freshConversation();
  const spoken: string[] = [];
  await takeTurn(convo, "Hello?", function (t) {
    spoken.push(t);
  });
  expect(spoken.join("")).toBe(REPEAT_LINE);
});

test("an interruption keeps only the words she got to say", async function () {
  script = [{ text: "Well, I was home all evening, detective." }];
  const convo = freshConversation();
  beforeCancelCheck = async function () {
    interrupt(convo, "Well, I was home");
  };
  const spoken: string[] = [];
  const result = await takeTurn(convo, "Where were you?", function (t) {
    spoken.push(t);
  });

  expect(result.ended).toBe(false);
  const last = convo.history[convo.history.length - 1];
  expect(last.parts?.[0]?.text).toBe("Well, I was home");
  expect(spoken.join("")).not.toContain(REPEAT_LINE);
  beforeCancelCheck = null;
});

test("after she breaks, the next question is the last one", async function () {
  const convo = createConversation(
    createGameState(pier, ["camera", "ledger"]),
    "Who is this?",
  );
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
    "I have phone records",
    function () {},
  );
  expect(confession.ended).toBe(false);
  expect(convo.game.stage).toBe(4);

  script = [{ text: "Daniel Crane. Now leave me alone." }];
  const followUp = await takeTurn(convo, "Who killed him?", function () {});
  expect(followUp.ended).toBe(true);
});

test("the slip is asked for on its turn, then she can be caught on it", async function () {
  const convo = freshConversation();
  for (let i = 1; i <= 2; i += 1) {
    script = [{ text: "Mm." }];
    await takeTurn(convo, "Question " + i, function () {});
  }
  expect(prompts.some((p) => p.includes("THIS TURN ONLY"))).toBe(false);

  script = [{ text: "That storm... the pier lamp was dead for weeks." }];
  await takeTurn(convo, "Tell me about the storm", function () {});
  expect(prompts[prompts.length - 1]).toContain("THIS TURN ONLY");
  expect(convo.game.slips.spoken).toEqual(["slip_lamp"]);

  script = [
    {
      text: "Gossip.",
      call: { id: "4", name: "catch_slip", args: { slip_id: "slip_lamp" } },
    },
    { text: "Everyone said so." },
  ];
  await takeTurn(convo, "How did you know the lamp was dead?", function () {});
  expect(convo.game.slips.caught).toEqual(["slip_lamp"]);
});

test("an interrupted turn does not use up the slip", async function () {
  const convo = freshConversation();
  convo.game.turns = 2;
  script = [{ text: "The pier lamp was dead." }];
  beforeCancelCheck = async function () {
    interrupt(convo, "The pier");
  };
  await takeTurn(convo, "Storm?", function () {});
  expect(convo.game.slips.spoken).toEqual([]);
  expect(convo.game.slips.pending).toBeNull();
  beforeCancelCheck = null;
});

test("every story can be played from the first word to the confession", async function () {
  for (const s of stories()) {
    prompts.length = 0;
    beforeCancelCheck = null;
    const convo = createConversation(createGameState(s), s.suspect.opening);
    const ids = clueIds(s);

    for (let i = 0; i < ids.length; i += 1) {
      script = [
        {
          text: "Hm.",
          call: {
            id: "c" + i,
            name: "present_evidence",
            args: { clue_id: ids[i] },
          },
        },
        { text: "I see." },
      ];
      const result = await takeTurn(convo, "I hold " + ids[i], function () {});
      expect(result.ended).toBe(false);
    }
    expect(convo.game.stage).toBe(4);
    expect(prompts[prompts.length - 1]).toContain(s.killer);

    script = [{ text: "It was them." }];
    const last = await takeTurn(convo, "Who did it?", function () {});
    expect(last.ended).toBe(true);
  }
});

test("a made-up slip is not counted when she never said it", async function () {
  const convo = freshConversation();
  convo.game.turns = 2;
  script = [{ text: "I was home all evening, detective." }];
  await takeTurn(convo, "Tell me about the storm", function () {});
  expect(convo.game.slips.spoken).toEqual([]);

  script = [
    {
      text: "I misspoke.",
      call: { id: "5", name: "catch_slip", args: { slip_id: "slip_lamp" } },
    },
    { text: "I said nothing of the kind." },
  ];
  await takeTurn(convo, "You said the pier lamp was dead!", function () {});
  expect(convo.game.slips.caught).toEqual([]);
});

test("the third insult closes the line even if the model forgets end_call", async function () {
  const convo = freshConversation();
  convo.game.abuse = 2;
  script = [
    {
      text: "That is enough.",
      call: { id: "a", name: "caller_was_abusive", args: {} },
    },
    { text: "Goodbye, detective." },
  ];
  const result = await takeTurn(convo, "You idiot", function () {});
  expect(result.ended).toBe(true);
});
