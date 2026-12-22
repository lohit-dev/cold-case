// Slips: small contradictions the suspect lets out while lying. The code decides
// when one is due, so the story does not depend on the model's mood.
// queueSlip -> the prompt asks for it this turn -> settleSlip (spoken) or dropSlip (turn cancelled).
import { findSlip } from "../case/story.ts";
import { FINAL_STAGE } from "./state.ts";
import type { GameState, Slip, ToolResult } from "../types.ts";

const TURNS_BETWEEN_SLIPS = 2;

function nextSlip(game: GameState): Slip | undefined {
  return game.story.slips.find(function (slip) {
    return !game.slips.spoken.includes(slip.id);
  });
}

export function pendingSlip(game: GameState): Slip | undefined {
  if (!game.slips.pending) return undefined;
  return findSlip(game.story, game.slips.pending);
}

// Called at the start of each caller turn.
export function queueSlip(game: GameState): void {
  if (game.slips.pending) return;
  if (game.stage >= FINAL_STAGE) return; // she is telling the truth now
  const slip = nextSlip(game);
  if (!slip) return;
  const earliest = Math.max(
    slip.fromTurn,
    game.slips.lastTurn + TURNS_BETWEEN_SLIPS,
  );
  if (game.turns < earliest) return;
  game.slips.pending = slip.id;
}

// The turn finished. The slip only counts if her words really contain it, because the
// model may have skipped it. If it did, the slip is tried again next turn.
export function settleSlip(game: GameState, said: string): void {
  const slip = pendingSlip(game);
  game.slips.pending = null;
  if (!slip) return;
  const words = said.toLowerCase();
  const wasSaid = slip.cues.some(function (cue) {
    return words.includes(cue.toLowerCase());
  });
  if (!wasSaid) return;
  game.slips.spoken.push(slip.id);
  game.slips.lastTurn = game.turns;
}

// The turn was cancelled, so the slip may not have been heard. It is tried again next turn.
export function dropSlip(game: GameState): void {
  game.slips.pending = null;
}

// The caller pounced on something. Only a slip that was really said counts.
export function catchSlip(game: GameState, args: unknown): ToolResult {
  const id =
    typeof args === "object" && args !== null && "slip_id" in args
      ? args.slip_id
      : undefined;
  const slip = findSlip(game.story, id);
  if (!slip || !game.slips.spoken.includes(slip.id)) {
    return {
      output:
        "You said nothing of the kind. Calmly deny it and ask what the caller is getting at.",
      end: false,
    };
  }
  if (game.slips.caught.includes(slip.id)) {
    return {
      output:
        "The caller already caught you on that. Snap at them for repeating it.",
      end: false,
    };
  }
  game.slips.caught.push(slip.id);
  return { output: slip.caught, end: false };
}
