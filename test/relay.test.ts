import { test, expect } from "bun:test";
import type { AddressInfo } from "node:net";
import { buildApp } from "../src/server/app.ts";

interface RelayEndMessage {
  type: string;
  handoffData: string;
}

function waitForMessage(
  ws: WebSocket,
  wantedType: string,
): Promise<RelayEndMessage> {
  return new Promise<RelayEndMessage>(function (resolve, reject) {
    const timer = setTimeout(function () {
      reject(new Error("no " + wantedType + " message"));
    }, 3000);
    ws.addEventListener("message", function (event: MessageEvent) {
      const message = JSON.parse(String(event.data)) as RelayEndMessage;
      if (message.type !== wantedType) return;
      clearTimeout(timer);
      resolve(message);
    });
  });
}

test("when the call hits its time cap the relay sends end with the case result", async function () {
  process.env.PUBLIC_HOST = "test.example.com";
  process.env.MEMORY_FILE = "/tmp/cold-case-relay-test/memory.json";
  process.env.MAX_CALL_MS = "50";

  const app = buildApp();
  await app.listen({ port: 0, host: "127.0.0.1" });
  const address = app.server.address();
  if (!address || typeof address === "string") {
    throw new Error("Expected the test server to use a TCP port");
  }
  const ws = new WebSocket(
    "ws://127.0.0.1:" + (address as AddressInfo).port + "/ws",
  );
  await new Promise(function (resolve) {
    ws.addEventListener("open", resolve);
  });

  const ended = waitForMessage(ws, "end");
  ws.send("this is not json"); // must be ignored, not crash the socket
  ws.send(JSON.stringify({ type: "setup", callSid: "CA1", from: "+15550077" }));
  const message = await ended;

  const summary = JSON.parse(message.handoffData);
  expect(summary.outcome).toBe("timed_out");
  expect(summary.points).toBe(0);
  expect(summary.files).toBe(0);

  delete process.env.MAX_CALL_MS;
  ws.close();
  await app.close();
});
