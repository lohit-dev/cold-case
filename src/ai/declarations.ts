// The tools as Gemini sees them. The game logic behind them is in game/tools.ts.
// They are built per story, because the evidence and slip ids differ between stories.
import { Type, type Tool } from "@google/genai";
import type { Story } from "../types.ts";

export function toolsFor(story: Story): Tool[] {
  const clueDescription = story.clues
    .map(function (clue) {
      return clue.id + " = " + clue.claim + ".";
    })
    .join(" ");

  return [
    {
      functionDeclarations: [
        {
          name: "present_evidence",
          description:
            "Call this when the caller says they HAVE one kind of evidence against you, even with no details. Not for bare accusations, guesses or questions.",
          parameters: {
            type: Type.OBJECT,
            properties: {
              clue_id: {
                type: Type.STRING,
                enum: story.clues.map(function (clue) {
                  return clue.id;
                }),
                description: clueDescription,
              },
            },
            required: ["clue_id"],
          },
        },
        {
          name: "catch_slip",
          description:
            "Call this when the caller points out a contradiction or something you let slip earlier. Use the slip id listed in your instructions.",
          parameters: {
            type: Type.OBJECT,
            properties: {
              slip_id: {
                type: Type.STRING,
                enum: story.slips.map(function (slip) {
                  return slip.id;
                }),
                description: "The slip the caller is pointing at.",
              },
            },
            required: ["slip_id"],
          },
        },
        {
          name: "caller_was_abusive",
          description:
            "Call this when the caller insults, swears at or threatens you.",
        },
        {
          name: "end_call",
          description: "Hang up. Say your final line first, then call this.",
        },
      ],
    },
  ];
}
