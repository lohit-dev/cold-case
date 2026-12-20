import { test, expect } from "bun:test";
import { createGameState } from "../src/game/state.ts";
import { applyTool } from "../src/game/tools.ts";

function freshGame() {
  return createGameState({ calls: 1, evidence: [], solved: false });
}

test("stage rises with each distinct piece of evidence", function () {
  const game = freshGame();
  expect(game.stage).toBe(1);
  applyTool(game, "present_evidence", { clue_id: "camera" });
  expect(game.stage).toBe(2);
  applyTool(game, "present_evidence", { clue_id: "ledger" });
  expect(game.stage).toBe(3);
  applyTool(game, "present_evidence", { clue_id: "phone_log" });
  expect(game.stage).toBe(4);
  expect(game.solved).toBe(true);
});

test("showing the same evidence twice does not advance the case", function () {
  const game = freshGame();
  applyTool(game, "present_evidence", { clue_id: "camera" });
  applyTool(game, "present_evidence", { clue_id: "camera" });
  expect(game.stage).toBe(2);
  expect(game.evidence.length).toBe(1);
});

test("made-up evidence is ignored", function () {
  const game = freshGame();
  applyTool(game, "present_evidence", { clue_id: "confession" });
  expect(game.stage).toBe(1);
});

test("third abusive remark makes her hang up", function () {
  const game = freshGame();
  applyTool(game, "caller_was_abusive", {});
  const second = applyTool(game, "caller_was_abusive", {});
  expect(second.output).toContain("hang up");
  const third = applyTool(game, "caller_was_abusive", {});
  expect(third.output).toContain("end_call");
});

test("end_call ends the call and unknown tools do nothing", function () {
  const game = freshGame();
  expect(applyTool(game, "end_call", {}).end).toBe(true);
  expect(applyTool(game, "launch_missiles", {}).end).toBe(false);
});

test("a returning caller keeps the clues already shown", function () {
  const game = createGameState({
    calls: 2,
    evidence: ["camera"],
    solved: false,
  });
  expect(game.stage).toBe(2);
  expect(game.evidence).toEqual(["camera"]);
});
