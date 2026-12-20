// The tools as Gemini sees them. The game logic behind them is in game/tools.ts.
import { Type } from "@google/genai";
import { CLUE_IDS } from "../case/clues.ts";

export const TOOL_DECLARATIONS = [
  {
    functionDeclarations: [
      {
        name: "present_evidence",
        description:
          "Call this when the caller says they HAVE one kind of evidence against Marta, even with no details. Not for bare accusations, guesses or questions.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            clue_id: {
              type: Type.STRING,
              enum: [...CLUE_IDS],
              description:
                "camera = harbor camera footage or any video of her. ledger = a ledger, books or paperwork showing money taken. phone_log = phone records or call logs showing her calls.",
            },
          },
          required: ["clue_id"],
        },
      },
      {
        name: "caller_was_abusive",
        description:
          "Call this when the caller insults, swears at or threatens Marta.",
      },
      {
        name: "end_call",
        description: "Hang up. Say your final line first, then call this.",
      },
    ],
  },
];
