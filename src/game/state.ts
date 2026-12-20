// Game state for one call. It lives in code, not in the model, so Marta cannot be talked past a stage.
import type { CallerRecord, ClueId, GameState } from "../types.ts";

export const FINAL_STAGE = 4;
export const MAX_ABUSE = 3;

export function stageFor(evidence: readonly ClueId[]): number {
  return Math.min(FINAL_STAGE, 1 + evidence.length);
}

// record is what we remember about this caller from earlier calls.
export function createGameState(record: CallerRecord): GameState {
  return {
    stage: stageFor(record.evidence),
    evidence: record.evidence.slice(),
    abuse: 0,
    solved: record.solved,
    calls: record.calls,
    turns: 0, // what the caller has said this call
    finalTurns: 0, // turns spent after she broke
  };
}
