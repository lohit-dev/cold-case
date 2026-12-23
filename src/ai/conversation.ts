// One phone conversation: history, tool rounds and interruptions.
import { buildSystemPrompt } from "../case/prompt.ts";
import { afterTurn } from "../game/ending.ts";
import { dropSlip, queueSlip, settleSlip } from "../game/slips.ts";
import { MAX_ABUSE } from "../game/state.ts";
import { applyTool } from "../game/tools.ts";
import { streamReply } from "./gemini.ts";
import type { Content, FunctionCall } from "@google/genai";
import type { Conversation, GameState } from "../types.ts";

// A reply can need a few rounds: speak, call a tool, then speak again.
const MAX_ROUNDS = 4;

// A phone line must never go silent, even if the model sends nothing.
export const GOODBYE_LINE = "We are done here, detective. Goodnight.";
export const REPEAT_LINE = "Hm? Say that again, detective.";

export function createConversation(
  game: GameState,
  openingLine: string,
): Conversation {
  return { game, openingLine, history: [], turn: 0, cut: "", ended: false };
}

function runTools(convo: Conversation, calls: FunctionCall[]): Content {
  const parts: NonNullable<Content["parts"]> = [];
  for (const call of calls) {
    const outcome = applyTool(convo.game, call.name ?? "", call.args);
    if (outcome.end) convo.ended = true;
    parts.push({
      functionResponse: {
        id: call.id,
        name: call.name,
        response: { output: outcome.output },
      },
    });
  }
  return { role: "user", parts };
}

// The caller talked over Marta: keep only what she got to say before being cut off.
function rememberSpoken(convo: Conversation, partial: string): void {
  let spoken = partial;
  if (convo.cut) {
    const at = partial.indexOf(convo.cut);
    if (at !== -1) spoken = partial.slice(0, at + convo.cut.length);
  }
  convo.cut = "";
  if (!spoken) return;
  convo.history.push({ role: "model", parts: [{ text: spoken }] });
}

// Nothing was said this turn: say a line so the caller is not left in silence.
function sayFallback(convo: Conversation, say: (token: string) => void): void {
  const line = convo.ended ? GOODBYE_LINE : REPEAT_LINE;
  say(line);
  const last = convo.history[convo.history.length - 1];
  if (last && last.role === "user")
    convo.history.push({ role: "model", parts: [{ text: line }] });
}

// One caller utterance in, Marta's spoken words out through onText.
export async function takeTurn(
  convo: Conversation,
  userText: string,
  onText: (token: string) => void,
): Promise<{ ended: boolean }> {
  convo.turn += 1;
  convo.game.turns += 1;
  const myTurn = convo.turn;
  convo.cut = "";
  convo.history.push({ role: "user", parts: [{ text: userText }] });
  queueSlip(convo.game);

  let spoken = "";
  function say(token: string): void {
    spoken += token;
    onText(token);
  }

  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    const reply = await streamReply({
      history: convo.history,
      systemPrompt: buildSystemPrompt(convo.game, convo.openingLine),
      story: convo.game.story,
      isCancelled: function () {
        return convo.turn !== myTurn;
      },
      onText: say,
    });

    if (reply.cancelled) {
      dropSlip(convo.game);
      rememberSpoken(convo, reply.text);
      return { ended: false };
    }
    if (reply.parts.length === 0) break;

    convo.history.push({ role: "model", parts: reply.parts });
    if (reply.calls.length === 0) break;

    convo.history.push(runTools(convo, reply.calls));
    if (convo.ended) break;
  }
  settleSlip(convo.game, spoken);
  if (spoken === "") sayFallback(convo, say);
  if (afterTurn(convo.game)) convo.ended = true;
  // Three insults close the line even if the model forgot to call end_call.
  if (convo.game.abuse >= MAX_ABUSE) convo.ended = true;
  return { ended: convo.ended };
}

// Cancels the turn that is currently streaming.
export function interrupt(
  convo: Conversation,
  utteranceUntilInterrupt: string,
): void {
  convo.cut = utteranceUntilInterrupt || "";
  convo.turn += 1;
}
