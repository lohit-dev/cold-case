// The three pieces of evidence the detective can claim to hold.
// label: what the detective has. reaction: how Marta must respond once it is shown.

export const CLUES = {
  camera: {
    label: "harbor camera footage of a yellow umbrella at Pier Nine at nine forty",
    reaction:
      "The caller has shown you the harbor camera footage. Your yellow umbrella was at Pier Nine at nine forty, so your story about being home is dead. " +
      "You are rattled. Stumble, correct yourself, and say you only walked past the pier for a minute. Do not say what you saw there.",
  },
  ledger: {
    label: "Edmund's duplicate ledger showing years of small withdrawals in her handwriting",
    reaction:
      "The caller has found the duplicate ledger in Edmund's office safe. It shows years of small withdrawals in your handwriting. " +
      "You are cornered. Admit you took the money, bargain, plead, and insist you did not kill him. Do not say who did.",
  },
  phone_log: {
    label: "phone records showing she called Daniel Crane at ten oh five that night",
    reaction:
      "The caller has your phone records. You called Daniel Crane, Edmund's nephew, at ten oh five that night. " +
      "There is nothing left to hide behind. You break, and finally tell the whole truth.",
  },
};

export const CLUE_IDS = Object.keys(CLUES);
