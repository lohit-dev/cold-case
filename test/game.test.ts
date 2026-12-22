import { test, expect } from "bun:test";
import { buildSystemPrompt } from "../src/case/prompt.ts";
import {
  afterTurn,
  decideOutcome,
  rankFor,
  scoreFor,
  summarize,
} from "../src/game/ending.ts";
import {
  dropSlip,
  pendingSlip,
  queueSlip,
  settleSlip,
} from "../src/game/slips.ts";
import { createGameState } from "../src/game/state.ts";
import { applyTool } from "../src/game/tools.ts";
import { clueIds, stories, story } from "./helpers.ts";

const pier = story("pier-nine");

// Settles the queued slip as if her reply really contained it.
function say(game: ReturnType<typeof createGameState>) {
  settleSlip(game, "Well... " + (pendingSlip(game)?.cues[0] ?? "") + ".");
}

function fresh() {
  return createGameState(pier);
}

test("stage rises with each distinct piece of evidence, in every story", function () {
  for (const s of stories()) {
    const game = createGameState(s);
    expect(game.stage).toBe(1);
    clueIds(s).forEach(function (id, index) {
      applyTool(game, "present_evidence", { clue_id: id });
      expect(game.stage).toBe(index + 2);
    });
  }
});

test("showing the same evidence twice, or made-up evidence, does nothing", function () {
  const game = fresh();
  applyTool(game, "present_evidence", { clue_id: "camera" });
  applyTool(game, "present_evidence", { clue_id: "camera" });
  applyTool(game, "present_evidence", { clue_id: "confession" });
  applyTool(game, "present_evidence", { clue_id: "will" }); // belongs to another story
  expect(game.stage).toBe(2);
  expect(game.evidence).toEqual(["camera"]);
});

test("the chat can start with files already shown, ignoring unknown ones", function () {
  const game = createGameState(pier, ["camera", "ledger", "bogus", "camera"]);
  expect(game.evidence).toEqual(["camera", "ledger"]);
  expect(game.stage).toBe(3);
});

test("third abusive remark makes her hang up", function () {
  const game = fresh();
  applyTool(game, "caller_was_abusive", {});
  expect(applyTool(game, "caller_was_abusive", {}).output).toContain("hang up");
  expect(applyTool(game, "caller_was_abusive", {}).output).toContain(
    "end_call",
  );
});

test("end_call ends the call and unknown tools do nothing", function () {
  expect(applyTool(fresh(), "end_call", {}).end).toBe(true);
  expect(applyTool(fresh(), "launch_missiles", {}).end).toBe(false);
});

// ---- scoring ----

function solvedGame(turns: number, slips = 0) {
  const game = createGameState(pier, clueIds(pier));
  game.turns = turns;
  game.slips.caught = pier.slips.slice(0, slips).map(function (s) {
    return s.id;
  });
  return game;
}

test("solving fast scores higher than solving slowly", function () {
  expect(scoreFor(solvedGame(8))).toBe(300 + 100 + 70);
  expect(scoreFor(solvedGame(20))).toBe(400);
});

test("each file and each caught slip is worth points, insults cost points", function () {
  const game = createGameState(pier, ["camera"]);
  expect(scoreFor(game)).toBe(100);
  game.slips.caught = ["slip_lamp"];
  expect(scoreFor(game)).toBe(150);
  game.abuse = 1;
  expect(scoreFor(game)).toBe(100);
  game.abuse = 9;
  expect(scoreFor(game)).toBe(0);
});

test("ranks follow how fast she was broken, and slips lift the rank", function () {
  const rank = function (turns: number, slips: number) {
    const game = solvedGame(turns, slips);
    return rankFor(game, scoreFor(game));
  };
  expect(rank(8, 0)).toBe("Senior Detective");
  expect(rank(8, 1)).toBe("Chief Inspector");
  expect(rank(12, 0)).toBe("Senior Detective");
  expect(rank(25, 0)).toBe("Detective");
  expect(rank(25, 2)).toBe("Senior Detective");
  expect(summarize(createGameState(pier, ["camera"]), "ended").rank).toBe(
    "Rookie",
  );
});

test("the four endings", function () {
  const open = function (abuse = 0) {
    const game = createGameState(pier, ["camera"]);
    game.abuse = abuse;
    return game;
  };
  expect(decideOutcome(solvedGame(9), "ended")).toBe("solved");
  expect(decideOutcome(open(3), "ended")).toBe("hung_up");
  expect(decideOutcome(open(), "timeout")).toBe("timed_out");
  expect(decideOutcome(open(), "ended")).toBe("walked_away");
  expect(decideOutcome(solvedGame(9), "timeout")).toBe("solved");
});

test("the summary names the story, the files and the slips", function () {
  const summary = summarize(solvedGame(9, 1), "ended");
  expect(summary.caseId).toBe("pier-nine");
  expect(summary.files).toBe(3);
  expect(summary.slips).toBe(1);
});

test("the line closes one follow-up after she breaks", function () {
  const game = createGameState(pier, ["camera", "ledger"]);
  expect(afterTurn(game)).toBe(false);
  applyTool(game, "present_evidence", { clue_id: "phone_log" });
  expect(afterTurn(game)).toBe(false);
  expect(afterTurn(game)).toBe(true);
});

// ---- slips ----

test("no slip before its turn, then one is queued", function () {
  const game = fresh();
  game.turns = 2;
  queueSlip(game);
  expect(game.slips.pending).toBeNull();
  game.turns = 3;
  queueSlip(game);
  expect(game.slips.pending).toBe("slip_lamp");
});

test("a queued slip shows in the prompt for that turn only", function () {
  const game = fresh();
  game.turns = 3;
  queueSlip(game);
  expect(buildSystemPrompt(game)).toContain("THIS TURN ONLY");
  expect(buildSystemPrompt(game)).toContain(pier.slips[0].tell);
  say(game);
  const later = buildSystemPrompt(game);
  expect(later).not.toContain("THIS TURN ONLY");
  expect(later).toContain("slip_lamp");
});

test("slips are spaced out, in order, and run out", function () {
  const game = fresh();
  game.turns = 3;
  queueSlip(game);
  say(game);
  game.turns = 4;
  queueSlip(game);
  expect(game.slips.pending).toBeNull();
  game.turns = 6;
  queueSlip(game);
  expect(game.slips.pending).toBe("slip_coat");
  say(game);
  game.turns = 20;
  queueSlip(game);
  expect(game.slips.pending).toBeNull();
  expect(game.slips.spoken).toEqual(["slip_lamp", "slip_coat"]);
});

test("a cancelled turn drops the slip and it is tried again", function () {
  const game = fresh();
  game.turns = 3;
  queueSlip(game);
  dropSlip(game);
  expect(game.slips.spoken).toEqual([]);
  game.turns = 4;
  queueSlip(game);
  expect(game.slips.pending).toBe("slip_lamp");
});

test("no slips once she is telling the truth", function () {
  const game = createGameState(pier, clueIds(pier));
  game.turns = 9;
  queueSlip(game);
  expect(game.slips.pending).toBeNull();
});

test("catching a slip needs it to have been said, and counts once", function () {
  const game = fresh();
  const early = applyTool(game, "catch_slip", { slip_id: "slip_lamp" });
  expect(early.output).toContain("said nothing of the kind");
  expect(game.slips.caught).toEqual([]);

  game.turns = 3;
  queueSlip(game);
  say(game);
  const caught = applyTool(game, "catch_slip", { slip_id: "slip_lamp" });
  expect(caught.output).toBe(pier.slips[0].caught);
  expect(game.slips.caught).toEqual(["slip_lamp"]);

  const again = applyTool(game, "catch_slip", { slip_id: "slip_lamp" });
  expect(again.output).toContain("already caught");
  expect(game.slips.caught.length).toBe(1);

  expect(
    applyTool(game, "catch_slip", { slip_id: "made_up" }).output,
  ).toContain("said nothing of the kind");
});

test("a caught slip leaves the prompt's open list", function () {
  const game = fresh();
  game.turns = 3;
  queueSlip(game);
  say(game);
  applyTool(game, "catch_slip", { slip_id: "slip_lamp" });
  expect(buildSystemPrompt(game)).not.toContain("slip_lamp");
});

test("a slip she skipped does not count, and is tried again", function () {
  const game = fresh();
  game.turns = 3;
  queueSlip(game);
  settleSlip(game, "I was home all evening, detective.");
  expect(game.slips.spoken).toEqual([]);
  expect(game.slips.pending).toBeNull();

  expect(
    applyTool(game, "catch_slip", { slip_id: "slip_lamp" }).output,
  ).toContain("said nothing of the kind");
  expect(game.slips.caught).toEqual([]);

  game.turns = 4;
  queueSlip(game);
  expect(game.slips.pending).toBe("slip_lamp");
});

test("slip words are matched without caring about capitals", function () {
  const game = fresh();
  game.turns = 3;
  queueSlip(game);
  settleSlip(game, "That LAMP was dead.");
  expect(game.slips.spoken).toEqual(["slip_lamp"]);
});
