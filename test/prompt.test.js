import { test, expect } from "bun:test";
import { greetingFor } from "../src/case/greeting.js";
import { buildSystemPrompt } from "../src/case/prompt.js";
import { createGameState } from "../src/game/state.js";

test("the secret is not in her prompt before the final stage", function () {
  const early = buildSystemPrompt(createGameState({ calls: 1, evidence: [], solved: false }));
  expect(early).not.toContain("Daniel");
  expect(early).not.toContain("shove");

  const rattled = buildSystemPrompt(createGameState({ calls: 1, evidence: ["camera", "ledger"], solved: false }));
  expect(rattled).not.toContain("Daniel Crane as the man");

  const broken = buildSystemPrompt(
    createGameState({ calls: 1, evidence: ["camera", "ledger", "phone_log"], solved: true }),
  );
  expect(broken).toContain("Daniel Crane");
});

test("early on she names the kinds of proof without revealing what they show", function () {
  const early = buildSystemPrompt(createGameState({ calls: 1, evidence: [], solved: false }));
  expect(early).toContain("camera footage, paperwork, phone records");
  expect(early).not.toContain("umbrella");
});

test("the prompt lists the evidence already shown", function () {
  const prompt = buildSystemPrompt(createGameState({ calls: 1, evidence: ["ledger"], solved: false }));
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
