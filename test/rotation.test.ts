import { test, expect } from "bun:test";
import {
  assignCase,
  assignForCall,
  takeAssignment,
} from "../src/game/assign.ts";
import { loadRotation, pickCase, saveRotation } from "../src/game/rotation.ts";
import { loadRecord } from "../src/memory/store.ts";
import { stories, useTempFiles } from "./helpers.ts";

test("callers get the stories in order and it wraps around", function () {
  const all = stories();
  const rotation = { next: 0 };
  const picked: string[] = [];
  for (let i = 0; i < all.length * 2; i += 1)
    picked.push(pickCase(all, rotation).id);
  const ids = all.map(function (s) {
    return s.id;
  });
  expect(picked).toEqual(ids.concat(ids));
});

test("it is fair: after many calls every story was used equally often", function () {
  const all = stories();
  const rotation = { next: 0 };
  const counts = new Map<string, number>();
  for (let i = 0; i < all.length * 7; i += 1) {
    const id = pickCase(all, rotation).id;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  for (const count of counts.values()) expect(count).toBe(7);
});

test("a caller never gets the story they just had", function () {
  const all = stories();
  const rotation = { next: 2 };
  const last = all[2].id;
  const story = pickCase(all, rotation, last);
  expect(story.id).not.toBe(last);
  expect(story.id).toBe(all[3].id);
  expect(rotation.next).toBe(4);
});

test("skipping wraps around the end of the list", function () {
  const all = stories();
  const rotation = { next: all.length - 1 };
  const story = pickCase(all, rotation, all[all.length - 1].id);
  expect(story.id).toBe(all[0].id);
});

test("with a single story, repeating is allowed", function () {
  const one = [stories()[0]];
  const rotation = { next: 0 };
  expect(pickCase(one, rotation, one[0].id).id).toBe(one[0].id);
});

test("the pointer survives a restart, and a broken file starts over", function () {
  useTempFiles();
  expect(loadRotation()).toEqual({ next: 0 });
  saveRotation({ next: 3 });
  expect(loadRotation()).toEqual({ next: 3 });
  process.env.ROTATION_FILE += ".bad";
  expect(loadRotation()).toEqual({ next: 0 });
});

test("different callers walk through the stories together, and each is remembered", function () {
  useTempFiles();
  const all = stories();
  const first = assignCase("+1");
  const second = assignCase("+2");
  expect(first.id).toBe(all[0].id);
  expect(second.id).toBe(all[1].id);
  expect(loadRecord("+1").lastCaseId).toBe(first.id);
});

test("one caller phoning again and again keeps getting a new story", function () {
  useTempFiles();
  let last = "";
  for (let i = 0; i < 12; i += 1) {
    const id = assignCase("+3").id;
    expect(id).not.toBe(last);
    last = id;
  }
});

test("the story chosen for the call is the one the socket receives", function () {
  useTempFiles();
  const chosen = assignForCall("CA-one", "+4");
  expect(takeAssignment("CA-one", "+4").id).toBe(chosen.id);
  // A retried TwiML request must preserve the story already in the briefing.
  expect(assignForCall("CA-one", "+4").id).toBe(chosen.id);
  expect(takeAssignment("CA-one", "+4").id).toBe(chosen.id);
});

test("simultaneous calls keep their stories when sockets connect out of order", function () {
  useTempFiles();
  const all = stories();
  const first = assignForCall("CA-first", "+41");
  const second = assignForCall("CA-second", "+42");

  expect(first.id).toBe(all[0].id);
  expect(second.id).toBe(all[1].id);
  expect(takeAssignment("CA-second", "+42").id).toBe(second.id);
  expect(takeAssignment("CA-first", "+41").id).toBe(first.id);
});

test("a repeated TwiML callback for one CallSid does not consume another story", function () {
  useTempFiles();
  const all = stories();
  const first = assignForCall("CA-retry", "+43");
  const retry = assignForCall("CA-retry", "+43");
  const nextCall = assignForCall("CA-next", "+44");

  expect(retry.id).toBe(first.id);
  expect(nextCall.id).toBe(all[1].id);
});
