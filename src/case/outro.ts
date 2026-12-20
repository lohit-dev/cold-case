// What the Chief says when the call is over, one ending per outcome.
import { CLUE_IDS } from "./clues.ts";
import type { GameSummary, Outcome, Rank } from "../types.ts";

export const RANKS: Rank[] = [
  "Rookie",
  "Detective",
  "Senior Detective",
  "Chief Inspector",
];

function filesLine(summary: GameSummary): string {
  return (
    "You used " +
    summary.files +
    " of " +
    CLUE_IDS.length +
    " files. Score: " +
    summary.points +
    "."
  );
}

const ENDINGS: Record<Outcome, (summary: GameSummary) => string> = {
  solved: function (summary: GameSummary) {
    return (
      "Detective, that is a confession. Daniel Crane was arrested this morning. " +
      "You broke Marta in " +
      summary.turns +
      " questions. " +
      filesLine(summary) +
      " Rank: " +
      summary.rank +
      ". Well done."
    );
  },
  hung_up: function (summary: GameSummary) {
    return (
      "Detective, Marta Voss hung up and called her solicitor. Without her, the case goes cold. " +
      filesLine(summary) +
      " Keep your temper next time."
    );
  },
  walked_away: function (summary: GameSummary) {
    return (
      "Detective, Marta Voss ended the call. Without proof she will not talk, and Daniel Crane walks free. " +
      filesLine(summary) +
      " Come back with the files."
    );
  },
  timed_out: function (summary: GameSummary) {
    return (
      "Detective, we are out of time. The trail goes cold and Daniel Crane walks free. " +
      filesLine(summary)
    );
  },
};

export const OUTCOMES = Object.keys(ENDINGS) as Outcome[];

export function outroFor(summary: GameSummary): string {
  return ENDINGS[summary.outcome](summary);
}
