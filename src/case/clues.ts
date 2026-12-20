// The three pieces of evidence the detective can claim to hold.
// label: what the detective has. reaction: how Marta must respond once it is shown.
import { CLUE_IDS, type Clue, type ClueId } from "../types.ts";

export { CLUE_IDS };

export const CLUES: Record<ClueId, Clue> = {
  camera: {
    label:
      "harbor camera footage of a yellow umbrella at Pier Nine at nine forty",
    reaction:
      "The caller says they have harbor camera footage of you with a yellow umbrella at Pier Nine at nine forty. Your claim of being home is exposed. " +
      "React the way your current stage allows.",
  },
  ledger: {
    label:
      "Edmund's duplicate ledger showing years of small withdrawals in her handwriting",
    reaction:
      "The caller says they have Edmund's duplicate ledger, with years of small withdrawals in your handwriting. Your secret about the money is exposed. " +
      "React the way your current stage allows.",
  },
  phone_log: {
    label:
      "phone records showing she called Daniel Crane at ten oh five that night",
    reaction:
      "The caller says they have phone records showing you called Daniel Crane, Edmund's nephew, at ten oh five that night. That call is hard to explain. " +
      "React the way your current stage allows.",
  },
};
