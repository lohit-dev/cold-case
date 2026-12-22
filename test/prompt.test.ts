import { test, expect } from "bun:test";
import { buildSystemPrompt } from "../src/case/prompt.ts";
import { toolsFor } from "../src/ai/declarations.ts";
import { createGameState } from "../src/game/state.ts";
import { clueIds, stories, story } from "./helpers.ts";

const pier = story("pier-nine");

test("early on she names the kinds of proof without revealing what they show", function () {
  const early = buildSystemPrompt(createGameState(pier));
  expect(early).toContain("camera footage, paperwork, phone records");
  expect(early).not.toContain("umbrella");
});

test("the prompt lists the evidence already shown", function () {
  const prompt = buildSystemPrompt(createGameState(pier, ["ledger"]));
  expect(prompt).toContain("duplicate ledger");
  expect(prompt).not.toContain("harbor camera footage of a figure");
});

test("she is told her opening line so she does not repeat it", function () {
  const game = createGameState(pier);
  expect(buildSystemPrompt(game, "Who is this?")).toContain("Do not repeat it");
  expect(buildSystemPrompt(game)).not.toContain("Do not repeat it");
});

test("the secret only comes out when its file has been shown", function () {
  const cornered = buildSystemPrompt(
    createGameState(pier, ["camera", "phone_log"]),
  );
  expect(cornered).toContain("only if this is among the evidence shown");
  expect(cornered).toContain("duplicate ledger");
});

test("once broken she does not stonewall", function () {
  const broken = buildSystemPrompt(createGameState(pier, clueIds(pier)));
  expect(broken).toContain("Do not stonewall");
});

test("she warns once before hanging up, and answers briefly", function () {
  const prompt = buildSystemPrompt(createGameState(pier));
  expect(prompt).toContain("warn once");
  expect(prompt).toContain("under thirty words");
});

test("each story's prompt is about its own suspect", function () {
  for (const s of stories()) {
    const prompt = buildSystemPrompt(createGameState(s));
    expect(prompt).toContain(s.suspect.name);
    for (const other of stories())
      if (other.id !== s.id) expect(prompt).not.toContain(other.suspect.name);
  }
});

test("the tools list only this story's evidence and slips", function () {
  for (const s of stories()) {
    const text = JSON.stringify(toolsFor(s));
    for (const id of clueIds(s)) expect(text).toContain('"' + id + '"');
    for (const slip of s.slips) expect(text).toContain(slip.id);
    for (const other of stories())
      if (other.id !== s.id)
        for (const id of clueIds(other))
          expect(text).not.toContain('"' + id + '"');
  }
});
