import type { Content, FunctionCall, Part } from "@google/genai";

export const CLUE_IDS = ["camera", "ledger", "phone_log"] as const;
export type ClueId = (typeof CLUE_IDS)[number];

export function isClueId(value: unknown): value is ClueId {
  return typeof value === "string" && CLUE_IDS.includes(value as ClueId);
}

export interface Clue {
  label: string;
  reaction: string;
}

export interface CallerRecord {
  calls: number;
  evidence: ClueId[];
  solved: boolean;
  lastCall?: string;
}

export interface GameState extends CallerRecord {
  stage: number;
  abuse: number;
  turns: number;
  finalTurns: number;
}

export type CallReason = "ended" | "timeout";
export type Outcome = "solved" | "hung_up" | "walked_away" | "timed_out";
export type Rank =
  "Rookie" | "Detective" | "Senior Detective" | "Chief Inspector";

export interface GameSummary {
  outcome: Outcome;
  points: number;
  rank: Rank;
  turns: number;
  files: number;
}

export interface ToolResult {
  output: string;
  end: boolean;
}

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
  isCancelled: () => boolean;
  onText: (text: string) => void;
}

export interface RelayCall {
  phone: string;
  convo: Conversation | null;
  timer: ReturnType<typeof setTimeout> | null;
  queue: Promise<void>;
}

export type RelayMessage =
  | { type: "setup"; from?: string; callSid: string }
  | { type: "prompt"; voicePrompt: string }
  | { type: "interrupt"; utteranceUntilInterrupt: string }
  | { type: "error"; description: string };
