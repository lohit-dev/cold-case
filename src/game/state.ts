// Game state for one call. It lives in code, not in the model, so the suspect cannot be talked past a stage.
import { findClue } from "../case/story.ts";
import type { GameState, Story } from "../types.ts";

export const FINAL_STAGE = 4;
export const MAX_ABUSE = 3;

export function stageFor(evidence: readonly string[]): number {
  return Math.min(FINAL_STAGE, 1 + evidence.length);
}

// evidence lets the text chat start with some files already shown.
export function createGameState(
  story: Story,
  evidence: string[] = [],
): GameState {
  const shown = evidence.filter(function (id, index) {
    return findClue(story, id) !== undefined && evidence.indexOf(id) === index;
  });
  return {
    story,
    stage: stageFor(shown),
    evidence: shown,
    abuse: 0,
    turns: 0, // what the caller has said this call
    finalTurns: 0, // turns spent after the suspect broke
    slips: { pending: null, spoken: [], caught: [], lastTurn: 0 },
  };
}
