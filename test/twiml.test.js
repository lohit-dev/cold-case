import { test, expect } from "bun:test";
import { saveRecord } from "../src/memory/store.js";
import { buildApp } from "../src/server/app.js";
import { escapeXml } from "../src/server/xml.js";

test("escapeXml makes text safe for an attribute", function () {
  expect(escapeXml('a & b < c > "d"')).toBe("a &amp; b &lt; c &gt; &quot;d&quot;");
});

test("/twiml opens the relay socket with Marta's greeting and voice", async function () {
  process.env.PUBLIC_HOST = "test.example.com";
  process.env.MEMORY_FILE = "/tmp/cold-case-twiml-test/memory.json";
  const app = buildApp();

  const res = await app.inject({
    method: "POST",
    url: "/twiml",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    payload: "From=%2B15550009",
  });

  expect(res.statusCode).toBe(200);
  expect(res.headers["content-type"]).toContain("text/xml");
  expect(res.body).toContain('url="wss://test.example.com/ws"');
  expect(res.body).toContain("Marta Voss");
  expect(res.body).toContain("<ConversationRelay");
  await app.close();
});

test("a first-time caller is briefed by the Chief before Marta picks up", async function () {
  process.env.PUBLIC_HOST = "test.example.com";
  process.env.MEMORY_FILE = "/tmp/cold-case-twiml-test/briefing-new.json";
  const app = buildApp();
  const res = await app.inject({
    method: "POST",
    url: "/twiml",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    payload: "From=%2B15550010",
  });

  expect(res.body).toContain("<Say");
  expect(res.body).toContain("this is the Chief");
  expect(res.body).toContain("yellow umbrella");
  expect(res.body.indexOf("<Say")).toBeLessThan(res.body.indexOf("<Connect>"));
  await app.close();
});

test("a returning caller gets the short briefing", async function () {
  process.env.PUBLIC_HOST = "test.example.com";
  process.env.MEMORY_FILE = "/tmp/cold-case-twiml-test/briefing-returning.json";
  saveRecord("+15550011", { calls: 1, evidence: [], solved: false });
  const app = buildApp();
  const res = await app.inject({
    method: "POST",
    url: "/twiml",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    payload: "From=%2B15550011",
  });

  expect(res.body).toContain("Marta Voss again");
  expect(res.body).not.toContain("yellow umbrella");
  await app.close();
});

test("/health answers ok", async function () {
  process.env.PUBLIC_HOST = "test.example.com";
  const app = buildApp();
  const res = await app.inject({ method: "GET", url: "/health" });
  expect(res.json()).toEqual({ ok: true });
  await app.close();
});
