import test from "node:test";
import assert from "node:assert/strict";
import { applyTool, createSession } from "./brain.js";
import { buildSystemPrompt } from "./case.js";

function freshState() {
  return createSession({ calls: 1, evidence: [], solved: false }).state;
}

test("stage rises with each distinct piece of evidence", function () {
  const state = freshState();
  assert.equal(state.stage, 1);
  applyTool(state, "present_evidence", { clue_id: "camera" });
  assert.equal(state.stage, 2);
  applyTool(state, "present_evidence", { clue_id: "ledger" });
  assert.equal(state.stage, 3);
  applyTool(state, "present_evidence", { clue_id: "phone_log" });
  assert.equal(state.stage, 4);
  assert.equal(state.solved, true);
});

test("showing the same evidence twice does not advance the case", function () {
  const state = freshState();
  applyTool(state, "present_evidence", { clue_id: "camera" });
  applyTool(state, "present_evidence", { clue_id: "camera" });
  assert.equal(state.stage, 2);
  assert.equal(state.evidence.length, 1);
});

test("made-up evidence is ignored", function () {
  const state = freshState();
  applyTool(state, "present_evidence", { clue_id: "confession" });
  assert.equal(state.stage, 1);
});

test("third abusive remark makes her hang up", function () {
  const state = freshState();
  applyTool(state, "caller_was_abusive", {});
  const second = applyTool(state, "caller_was_abusive", {});
  assert.ok(second.output.includes("hang up"));
  const third = applyTool(state, "caller_was_abusive", {});
  assert.ok(third.output.includes("end_call"));
});

test("the secret is not in her prompt before the final stage", function () {
  const early = buildSystemPrompt(freshState());
  assert.ok(!early.includes("Daniel"));
  assert.ok(!early.includes("shove"));

  const late = createSession({ calls: 1, evidence: ["camera", "ledger", "phone_log"], solved: true }).state;
  assert.ok(buildSystemPrompt(late).includes("Daniel Crane"));
});

test("a returning caller keeps the clues already shown", function () {
  const session = createSession({ calls: 2, evidence: ["camera"], solved: false });
  assert.equal(session.state.stage, 2);
  assert.ok(buildSystemPrompt(session.state).includes("phoned you before"));
});
