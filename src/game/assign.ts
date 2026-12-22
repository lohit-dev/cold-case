// Hands a story to each new call. Twilio asks for the TwiML first (/twiml), then opens the
// WebSocket (/ws), so the story chosen at /twiml is remembered by CallSid until the socket asks for it.
import { getStories } from "../case/library.ts";
import { loadRecord, saveRecord } from "../memory/store.ts";
import { loadRotation, pickCase, saveRotation } from "./rotation.ts";
import type { Story } from "../types.ts";

const MAX_REMEMBERED_CALLS = 500;
// Keep recent assignments after the socket takes them so a retried /twiml request
// for the same CallSid still gets the story named in the original briefing.
const assignments = new Map<string, string>(); // CallSid -> story id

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
  if (callSid) {
    const existingId = assignments.get(callSid);
    const existing = getStories().find(function (story) {
      return story.id === existingId;
    });
    if (existing) return existing;
  }

  const story = assignCase(phone);
  if (!callSid) return story;
  if (assignments.size >= MAX_REMEMBERED_CALLS) {
    const oldest = assignments.keys().next().value;
    if (oldest !== undefined) assignments.delete(oldest);
  }
  assignments.set(callSid, story.id);
  return story;
}

// Called from the WebSocket setup. If the server restarted between the two, choose again.
export function takeAssignment(callSid: string, phone: string): Story {
  const id = assignments.get(callSid);
  const story = getStories().find(function (candidate) {
    return candidate.id === id;
  });
  return story ?? assignCase(phone);
}
