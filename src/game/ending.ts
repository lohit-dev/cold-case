// How a call ends, and how it is scored.
import { FINAL_STAGE, MAX_ABUSE } from "./state.ts";
import type {
  CallReason,
  GameState,
  GameSummary,
  Outcome,
  Rank,
} from "../types.ts";

const POINTS_PER_FILE = 100;
const POINTS_PER_SLIP = 50;
const SOLVED_BONUS = 100;
const SPEED_BUDGET = 15; // questions
const SPEED_POINTS = 10; // per question left in the budget
const ABUSE_PENALTY = 50;
const CHIEF_SCORE = 520;
const SENIOR_SCORE = 420;
const TURNS_AFTER_BREAKING = 2; // she confesses, the caller gets one follow-up, then the line closes

export function isSolved(game: GameState): boolean {
  return game.stage === FINAL_STAGE;
}

// Called after every completed turn. True when the line should close.
export function afterTurn(game: GameState): boolean {
  if (!isSolved(game)) return false;
  game.finalTurns += 1;
  return game.finalTurns >= TURNS_AFTER_BREAKING;
}

// reason is why the call is closing: "ended" (the suspect or the game closed it) or "timeout".
export function decideOutcome(game: GameState, reason: CallReason): Outcome {
  if (isSolved(game)) return "solved";
  if (game.abuse >= MAX_ABUSE) return "hung_up";
  if (reason === "timeout") return "timed_out";
  return "walked_away";
}

export function scoreFor(game: GameState): number {
  let points =
    game.evidence.length * POINTS_PER_FILE +
    game.slips.caught.length * POINTS_PER_SLIP;
  if (isSolved(game))
    points +=
      SOLVED_BONUS + Math.max(0, SPEED_BUDGET - game.turns) * SPEED_POINTS;
  points -= game.abuse * ABUSE_PENALTY;
  return Math.max(0, points);
}

export function rankFor(game: GameState, points: number): Rank {
  if (!isSolved(game)) return "Rookie";
  if (points >= CHIEF_SCORE) return "Chief Inspector";
  if (points >= SENIOR_SCORE) return "Senior Detective";
  return "Detective";
}

export function summarize(game: GameState, reason: CallReason): GameSummary {
  const points = scoreFor(game);
  return {
    caseId: game.story.id,
    outcome: decideOutcome(game, reason),
    points,
    rank: rankFor(game, points),
    turns: game.turns,
    files: game.evidence.length,
    slips: game.slips.caught.length,
  };
}
