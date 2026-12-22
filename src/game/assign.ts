// Hands a story to each new call. Twilio asks for the TwiML first (/twiml), then opens the
// WebSocket (/ws), so the story chosen at /twiml is remembered by CallSid until the socket asks for it.
import { getStories } from "../case/library.ts";
import { loadRecord, saveRecord } from "../memory/store.ts";
import { loadRotation, pickCase, saveRotation } from "./rotation.ts";
import type { Story } from "../types.ts";

const MAX_WAITING = 500;
const waiting = new Map<string, string>(); // CallSid -> story id

// Picks the caller's story: the next in line, never the one they just played.
export function assignCase(phone: string): Story {
  const record = loadRecord(phone);
  const rotation = loadRotation();
  const story = pickCase(getStories(), rotation, record.lastCaseId);
  saveRotation(rotation);
  record.lastCaseId = story.id;
  saveRecord(phone, record);
  return story;
}

// Called from /twiml: choose, and keep the choice for the WebSocket.
export function assignForCall(
  callSid: string | undefined,
  phone: string,
): Story {
  const story = assignCase(phone);
  if (!callSid) return story;
  if (waiting.size >= MAX_WAITING) {
    const oldest = waiting.keys().next().value;
    if (oldest !== undefined) waiting.delete(oldest);
  }
  waiting.set(callSid, story.id);
  return story;
}

// Called from the WebSocket setup. If the server restarted between the two, choose again.
export function takeAssignment(callSid: string, phone: string): Story {
  const id = waiting.get(callSid);
  waiting.delete(callSid);
  const story = getStories().find(function (candidate) {
    return candidate.id === id;
  });
  return story ?? assignCase(phone);
}
