import type { Content, FunctionCall, Part } from "@google/genai";

// ---- Story data (cases/*.json) ----

export interface Clue {
  id: string;
  kind: string; // "camera footage": the kind of proof, used when the suspect needles the caller
  label: string; // what the detective holds, as the suspect sees it
  briefing: string; // what the Chief says about this file
  claim: string; // how the model recognises that the caller claims this file
  reaction: string; // how the suspect must react once it is shown
}

export interface Slip {
  id: string;
  fromTurn: number; // earliest caller turn at which it may be worked in
  cues: string[]; // words that show the slip was really said (any one of them)
  tell: string; // what the suspect lets out, as a casual aside
  caught: string; // how the suspect reacts once the caller pounces on it
}

export interface Suspect {
  name: string;
  voice: string | null; // TTS voice id, or null for the default voice
  opening: string;
  persona: string[];
  guarded: string[];
  rattled: string[];
  cornered: string[];
  secret: { clue: string; admit: string };
  broken: string[];
}

export interface Story {
  id: string;
  title: string;
  briefing: { intro: string; suspect: string };
  suspect: Suspect;
  clues: Clue[];
  slips: Slip[];
  killer: string;
  endings: Record<Outcome, string>;
}

// ---- Callers and games ----

export type Outcome = "solved" | "hung_up" | "walked_away" | "timed_out";
export type Rank =
  "Rookie" | "Detective" | "Senior Detective" | "Chief Inspector";
export type CallReason = "ended" | "timeout";

export interface CaseResult {
  caseId: string;
  outcome: Outcome;
  points: number;
  rank: Rank;
}

export interface CallerRecord {
  calls: number;
  lastCaseId?: string;
  results: CaseResult[];
  lastCall?: string;
}

export interface Rotation {
  next: number;
}

export interface SlipState {
  pending: string | null; // queued for the turn being answered
  spoken: string[]; // she has let these out
  caught: string[]; // the caller pounced on these
  lastTurn: number; // turn on which the last slip was spoken
}

export interface GameState {
  story: Story;
  stage: number;
  evidence: string[];
  abuse: number;
  turns: number;
  finalTurns: number;
  slips: SlipState;
}

export interface GameSummary {
  caseId: string;
  outcome: Outcome;
  points: number;
  rank: Rank;
  turns: number;
  files: number;
  slips: number;
}

export interface ToolResult {
  output: string;
  end: boolean;
}

// ---- The live conversation ----

export interface Conversation {
  game: GameState;
  openingLine: string;
  history: Content[];
  turn: number;
  cut: string;
  ended: boolean;
}

export interface ModelReply {
  parts: Part[];
  calls: FunctionCall[];
  text: string;
  cancelled: boolean;
}

export interface StreamReplyOptions {
  history: Content[];
  systemPrompt: string;
  story: Story;
  isCancelled: () => boolean;
  onText: (text: string) => void;
}

export interface RelayCall {
  phone: string;
  convo: Conversation | null;
  timer: ReturnType<typeof setTimeout> | null;
  queue: Promise<void>;
  summary: GameSummary | null; // set once the call is closed
  recorded: boolean;
  counted: boolean; // holds one of the concurrent call slots
}

export type RelayMessage =
  | { type: "setup"; from?: string; callSid: string }
  | { type: "prompt"; voicePrompt: string }
  | { type: "interrupt"; utteranceUntilInterrupt: string }
  | { type: "error"; description: string };
