// The tools as Gemini sees them. The game logic behind them is in game/tools.js.
import { Type } from "@google/genai";
import { CLUE_IDS } from "../case/clues.js";

export const TOOL_DECLARATIONS = [
  {
    functionDeclarations: [
      {
        name: "present_evidence",
        description:
          "Call this when the caller clearly states they HAVE one specific piece of evidence. Not for guesses or questions.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            clue_id: {
              type: Type.STRING,
              enum: CLUE_IDS,
              description:
                "camera = harbor camera footage of the yellow umbrella. ledger = the duplicate ledger showing the withdrawals. phone_log = phone records of her call to Daniel Crane.",
            },
          },
          required: ["clue_id"],
        },
      },
      {
        name: "caller_was_abusive",
        description: "Call this when the caller insults, swears at or threatens Marta.",
      },
      {
        name: "end_call",
        description: "Hang up. Say your final line first, then call this.",
      },
    ],
  },
];
