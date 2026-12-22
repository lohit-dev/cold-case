// What the Chief says when the call is over: the story's own ending for the outcome, then the score.
import type { GameSummary, Outcome, Rank, Story } from "../types.ts";

export const RANKS: Rank[] = [
  "Rookie",
  "Detective",
  "Senior Detective",
  "Chief Inspector",
];

export const OUTCOMES: Outcome[] = [
  "solved",
  "hung_up",
  "walked_away",
  "timed_out",
];

function plural(count: number, word: string): string {
  return count + " " + word + (count === 1 ? "" : "s");
}

function statsLine(story: Story, summary: GameSummary): string {
  const line =
    "You used " +
    summary.files +
    " of " +
    story.clues.length +
    " files and caught " +
    plural(summary.slips, "slip") +
    ". Score: " +
    summary.points +
    ".";
  if (summary.outcome !== "solved") return line;
  return (
    "It took you " +
    plural(summary.turns, "question") +
    ". " +
    line +
    " Rank: " +
    summary.rank +
    ". Well done."
  );
}

export function outroFor(story: Story, summary: GameSummary): string {
  return story.endings[summary.outcome] + " " + statsLine(story, summary);
}
