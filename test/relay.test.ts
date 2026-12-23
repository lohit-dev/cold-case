import { test, expect } from "bun:test";
import type { AddressInfo } from "node:net";
import { loadRecord } from "../src/memory/store.ts";
import { buildApp } from "../src/server/app.ts";
import { stories, useTempFiles } from "./helpers.ts";

interface RelayMessage {
  type: string;
  handoffData: string;
}

function waitForMessage(
  ws: WebSocket,
  wantedType: string,
): Promise<RelayMessage> {
  return new Promise<RelayMessage>(function (resolve, reject) {
    const timer = setTimeout(function () {
      reject(new Error("no " + wantedType + " message"));
    }, 3000);
    ws.addEventListener("message", function (event: MessageEvent) {
      const message = JSON.parse(String(event.data)) as RelayMessage;
      if (message.type !== wantedType) return;
      clearTimeout(timer);
      resolve(message);
    });
  });
}

async function connect(app: ReturnType<typeof buildApp>) {
  await app.listen({ port: 0, host: "127.0.0.1" });
  const address = app.server.address() as AddressInfo;
  const ws = new WebSocket("ws://127.0.0.1:" + address.port + "/ws");
  await new Promise(function (resolve) {
    ws.addEventListener("open", resolve);
  });
  return ws;
}

test("a call is played on the story Twilio was told about, and the result is remembered", async function () {
  useTempFiles();
  process.env.MAX_CALL_MS = "80";
  const app = buildApp();

  await app.inject({
    method: "POST",
    url: "/twiml",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    payload: "From=%2B15550077&CallSid=CA77",
  });
  const ws = await connect(app);
  const ended = waitForMessage(ws, "end");
  ws.send("this is not json"); // must be ignored, not crash the socket
  ws.send(
    JSON.stringify({ type: "setup", callSid: "CA77", from: "+15550077" }),
  );
  const message = await ended;

  const summary = JSON.parse(message.handoffData);
  expect(summary.caseId).toBe(stories()[0].id);
  expect(summary.outcome).toBe("timed_out");
  expect(summary.points).toBe(0);

  ws.close();
  await new Promise((resolve) => setTimeout(resolve, 100));
  const record = loadRecord("+15550077");
  expect(record.calls).toBe(1);
  expect(record.results).toEqual([
    {
      caseId: stories()[0].id,
      outcome: "timed_out",
      points: 0,
      rank: "Rookie",
    },
  ]);

  delete process.env.MAX_CALL_MS;
  await app.close();
});

test("a caller who hangs up early is recorded once as walking away", async function () {
  useTempFiles();
  const app = buildApp();
  const ws = await connect(app);
  ws.send(
    JSON.stringify({ type: "setup", callSid: "CA78", from: "+15550078" }),
  );
  await new Promise((resolve) => setTimeout(resolve, 50));
  ws.close();
  await new Promise((resolve) => setTimeout(resolve, 100));

  const record = loadRecord("+15550078");
  expect(record.results.length).toBe(1);
  expect(record.results[0].outcome).toBe("walked_away");
  await app.close();
});

test("when every line is busy a new caller is told so and dropped", async function () {
  useTempFiles();
  process.env.MAX_CONCURRENT_CALLS = "0";
  const app = buildApp();
  const ws = await connect(app);
  const busy = new Promise<string>(function (resolve) {
    ws.addEventListener("message", function (event: MessageEvent) {
      resolve(String(event.data));
    });
  });
  ws.send(
    JSON.stringify({ type: "setup", callSid: "CA79", from: "+15550079" }),
  );
  expect(await busy).toContain("busy");
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(loadRecord("+15550079").calls).toBe(0);
  delete process.env.MAX_CONCURRENT_CALLS;
  await app.close();
});
