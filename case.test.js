import { test, expect } from "bun:test";
import { applyTool, createSession } from "./brain.js";
import { buildSystemPrompt } from "./case.js";

function freshState() {
  return createSession({ calls: 1, evidence: [], solved: false }).state;
}

test("stage rises with each distinct piece of evidence", function () {
  const state = freshState();
  expect(state.stage).toBe(1);
  applyTool(state, "present_evidence", { clue_id: "camera" });
  expect(state.stage).toBe(2);
  applyTool(state, "present_evidence", { clue_id: "ledger" });
  expect(state.stage).toBe(3);
  applyTool(state, "present_evidence", { clue_id: "phone_log" });
  expect(state.stage).toBe(4);
  expect(state.solved).toBe(true);
});

test("showing the same evidence twice does not advance the case", function () {
  const state = freshState();
  applyTool(state, "present_evidence", { clue_id: "camera" });
  applyTool(state, "present_evidence", { clue_id: "camera" });
  expect(state.stage).toBe(2);
  expect(state.evidence.length).toBe(1);
});

test("made-up evidence is ignored", function () {
  const state = freshState();
  applyTool(state, "present_evidence", { clue_id: "confession" });
  expect(state.stage).toBe(1);
});

test("third abusive remark makes her hang up", function () {
  const state = freshState();
  applyTool(state, "caller_was_abusive", {});
  const second = applyTool(state, "caller_was_abusive", {});
  expect(second.output).toContain("hang up");
  const third = applyTool(state, "caller_was_abusive", {});
  expect(third.output).toContain("end_call");
});

test("the secret is not in her prompt before the final stage", function () {
  const early = buildSystemPrompt(freshState());
  expect(early).not.toContain("Daniel");
  expect(early).not.toContain("shove");

  const late = createSession({
    calls: 1,
    evidence: ["camera", "ledger", "phone_log"],
    solved: true,
  }).state;
  expect(buildSystemPrompt(late)).toContain("Daniel Crane");
});

test("a returning caller keeps the clues already shown", function () {
  const session = createSession({
    calls: 2,
    evidence: ["camera"],
    solved: false,
  });
  expect(session.state.stage).toBe(2);
  expect(buildSystemPrompt(session.state)).toContain("phoned you before");
});
