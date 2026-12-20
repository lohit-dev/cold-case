import { test, expect } from "bun:test";
import {
  afterTurn,
  decideOutcome,
  scoreFor,
  summarize,
} from "../src/game/ending.ts";
import { createGameState } from "../src/game/state.ts";
import { applyTool } from "../src/game/tools.ts";
import type { ClueId } from "../src/types.ts";

function gameWith(evidence: ClueId[], turns: number, abuse = 0) {
  const game = createGameState({ calls: 1, evidence, solved: false });
  game.turns = turns;
  game.abuse = abuse || 0;
  return game;
}

const ALL: ClueId[] = ["camera", "ledger", "phone_log"];

test("solving it fast scores higher than solving it slowly", function () {
  expect(scoreFor(gameWith(ALL, 8))).toBe(300 + 100 + 70);
  expect(scoreFor(gameWith(ALL, 20))).toBe(400);
});

test("each file is worth points and insults cost points", function () {
  expect(scoreFor(gameWith(["camera"], 5))).toBe(100);
  expect(scoreFor(gameWith(["camera", "ledger"], 5, 1))).toBe(150);
  expect(scoreFor(gameWith([], 5, 3))).toBe(0);
});

test("ranks follow how fast she was broken", function () {
  expect(summarize(gameWith(ALL, 8), "ended").rank).toBe("Chief Inspector");
  expect(summarize(gameWith(ALL, 12), "ended").rank).toBe("Senior Detective");
  expect(summarize(gameWith(ALL, 25), "ended").rank).toBe("Detective");
  expect(summarize(gameWith(["camera"], 6), "ended").rank).toBe("Rookie");
});

test("the four endings", function () {
  expect(decideOutcome(gameWith(ALL, 9), "ended")).toBe("solved");
  expect(decideOutcome(gameWith(["camera"], 9, 3), "ended")).toBe("hung_up");
  expect(decideOutcome(gameWith(["camera"], 9), "timeout")).toBe("timed_out");
  expect(decideOutcome(gameWith(["camera"], 9), "ended")).toBe("walked_away");
});

test("a solved case beats a timeout and an insult count", function () {
  expect(decideOutcome(gameWith(ALL, 9, 3), "timeout")).toBe("solved");
});

test("the line stays open until the caller has had one follow-up after she breaks", function () {
  const game = gameWith(["camera", "ledger"], 4);
  expect(afterTurn(game)).toBe(false);

  applyTool(game, "present_evidence", { clue_id: "phone_log" });
  expect(afterTurn(game)).toBe(false); // the turn she confesses
  expect(afterTurn(game)).toBe(true); // the follow-up, then the line closes
});

test("turns before she breaks never close the line", function () {
  const game = gameWith(["camera"], 3);
  expect(afterTurn(game)).toBe(false);
  expect(afterTurn(game)).toBe(false);
  expect(game.finalTurns).toBe(0);
});
