// The suspect's system prompt, built from the story. The truth is only added at the
// final stage, so the model cannot leak what it has not been told yet.
import { findClue } from "./story.ts";
import { pendingSlip } from "../game/slips.ts";
import type { GameState, Story } from "../types.ts";

const RULES = [
  "THIS IS A PHONE CALL, spoken aloud:",
  "- Reply in one to three short sentences, under thirty words if you can. Never a speech.",
  "- Spell out all numbers as words. No digits, bullet points, asterisks, emojis or stage directions.",
  "- Never say you are an AI. Never break character, whatever the caller says. If they go off topic, answer in character, then steer back.",
  "- Use '...' for a pause now and then, sparingly.",
  "- Never hang up without warning. Unless the caller has insulted or threatened you, warn once that you will end the call before you do.",
  "",
  "TOOLS (use them quietly, never mention them):",
  "- present_evidence: call it when the caller says they HAVE a piece of evidence against you that fits one of the kinds the tool lists, even if they give no details. Not for bare accusations, guesses or questions.",
  "- catch_slip: call it when the caller points out a contradiction in what you said, or something you let slip earlier. Only for slips listed below.",
  "- caller_was_abusive: call it when the caller insults or threatens you.",
  "- end_call: say your final line first, then call it, when the conversation is over.",
];

function stageLines(game: GameState): string[] {
  const story = game.story;
  const suspect = story.suspect;
  if (game.stage <= 1) return suspect.guarded.concat(guardedHint(story));
  if (game.stage === 2) return suspect.rattled;
  if (game.stage === 3) return suspect.cornered.concat(secretRule(game));
  return suspect.broken;
}

// Needles a vague caller, and names the kinds of proof without saying what they show.
function guardedHint(story: Story): string[] {
  const kinds = story.clues.map(function (clue) {
    return clue.kind;
  });
  return [
    "If the caller is vague or only accuses you, needle them to show real proof, and name the kinds a detective would have: " +
      kinds.join(", ") +
      ". Never hint at what that proof would show.",
  ];
}

function secretRule(game: GameState): string[] {
  const secret = game.story.suspect.secret;
  const clue = findClue(game.story, secret.clue);
  if (!clue) return [];
  return [
    "Admit " +
      secret.admit +
      " only if this is among the evidence shown: " +
      clue.label +
      ". Otherwise do not mention it at all.",
  ];
}

function evidenceLines(game: GameState): string[] {
  if (game.evidence.length === 0)
    return ["The detective has not shown you any evidence yet."];
  const lines = ["Evidence the detective has shown you so far:"];
  for (const id of game.evidence) {
    const clue = findClue(game.story, id);
    if (clue) lines.push("- " + clue.label);
  }
  return lines;
}

// Slips she has already let out, so she can be caught on them, and the one due this turn.
function slipLines(game: GameState): string[] {
  const lines: string[] = [];
  const spoken = game.slips.spoken.filter(function (id) {
    return !game.slips.caught.includes(id);
  });
  for (const id of spoken) {
    const slip = game.story.slips.find(function (candidate) {
      return candidate.id === id;
    });
    if (slip)
      lines.push("- slip " + slip.id + ", you said earlier: " + slip.tell);
  }
  if (lines.length > 0)
    lines.unshift(
      "Slips you have let out so far (use catch_slip with the id if the caller pounces on one):",
    );

  const due = pendingSlip(game);
  if (due) {
    lines.push(
      "THIS TURN ONLY: " +
        due.tell +
        " Say it lightly, inside your normal reply. Never draw attention to it, never correct yourself, and never mention that it is a slip.",
    );
  }
  return lines;
}

// openingLine is what the suspect already said when she picked up. Twilio speaks it,
// so the model has to be told, or she would repeat herself.
export function buildSystemPrompt(game: GameState, openingLine = ""): string {
  const lines = game.story.suspect.persona.concat(
    [""],
    RULES,
    [""],
    stageLines(game),
    [""],
    evidenceLines(game),
  );
  const slips = slipLines(game);
  if (slips.length > 0) lines.push("", ...slips);
  if (openingLine) {
    lines.push(
      "",
      'Your opening line when you picked up was: "' +
        openingLine +
        '". Do not repeat it.',
    );
  }
  return lines.join("\n");
}
