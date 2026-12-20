import { test, expect } from "bun:test";
import { briefingFor } from "../src/case/briefing.ts";
import { CLUES, CLUE_IDS } from "../src/case/clues.ts";
import { greetingFor } from "../src/case/greeting.ts";
import { buildSystemPrompt } from "../src/case/prompt.ts";
import { createGameState } from "../src/game/state.ts";

test("the secret is not in her prompt before the final stage", function () {
  const early = buildSystemPrompt(
    createGameState({ calls: 1, evidence: [], solved: false }),
  );
  expect(early).not.toContain("Daniel");
  expect(early).not.toContain("shove");

  const rattled = buildSystemPrompt(
    createGameState({
      calls: 1,
      evidence: ["camera", "ledger"],
      solved: false,
    }),
  );
  expect(rattled).not.toContain("Daniel Crane as the man");

  const broken = buildSystemPrompt(
    createGameState({
      calls: 1,
      evidence: ["camera", "ledger", "phone_log"],
      solved: true,
    }),
  );
  expect(broken).toContain("Daniel Crane");
});

test("early on she names the kinds of proof without revealing what they show", function () {
  const early = buildSystemPrompt(
    createGameState({ calls: 1, evidence: [], solved: false }),
  );
  expect(early).toContain("camera footage, paperwork, phone records");
  expect(early).not.toContain("umbrella");
});

test("the prompt lists the evidence already shown", function () {
  const prompt = buildSystemPrompt(
    createGameState({ calls: 1, evidence: ["ledger"], solved: false }),
  );
  expect(prompt).toContain("duplicate ledger");
});

test("she is told her opening line so she does not repeat it", function () {
  const game = createGameState({ calls: 1, evidence: [], solved: false });
  expect(buildSystemPrompt(game, "Who is this?")).toContain("Do not repeat it");
  expect(buildSystemPrompt(game)).not.toContain("Do not repeat it");
});

test("a returning caller is remembered in the prompt", function () {
  const game = createGameState({ calls: 2, evidence: [], solved: false });
  expect(buildSystemPrompt(game)).toContain("phoned you before");
});

test("greeting changes with what she remembers", function () {
  const first = greetingFor({ calls: 0, solved: false });
  const again = greetingFor({ calls: 1, solved: false });
  const solved = greetingFor({ calls: 2, solved: true });
  expect(new Set([first, again, solved]).size).toBe(3);
});

test("the money only comes out when the ledger has been shown", function () {
  const cornered = buildSystemPrompt(
    createGameState({
      calls: 1,
      evidence: ["camera", "phone_log"],
      solved: false,
    }),
  );
  expect(cornered).toContain(
    "only if the duplicate ledger is among the evidence shown",
  );
});

test("once broken she does not stonewall", function () {
  const broken = buildSystemPrompt(
    createGameState({
      calls: 1,
      evidence: ["camera", "ledger", "phone_log"],
      solved: true,
    }),
  );
  expect(broken).toContain("Do not stonewall");
});

test("no clue reaction hands her the confession, the stage decides that", function () {
  for (const id of CLUE_IDS) {
    expect(CLUES[id].reaction).not.toContain("truth");
    expect(CLUES[id].reaction).toContain("current stage");
  }
});

test("the briefing states the goal and that the Chief keeps score", function () {
  const text = briefingFor({ calls: 0, solved: false });
  expect(text).toContain("what really happened on that pier");
  expect(text).toContain("keeping score");
});
