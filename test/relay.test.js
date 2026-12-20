import { test, expect } from "bun:test";
import { buildApp } from "../src/server/app.js";

function waitForMessage(ws, wantedType) {
  return new Promise(function (resolve, reject) {
    const timer = setTimeout(function () {
      reject(new Error("no " + wantedType + " message"));
    }, 3000);
    ws.addEventListener("message", function (event) {
      const message = JSON.parse(event.data);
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
  const ws = new WebSocket("ws://127.0.0.1:" + app.server.address().port + "/ws");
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
