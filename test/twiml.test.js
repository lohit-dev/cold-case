import { test, expect } from "bun:test";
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

test("/health answers ok", async function () {
  process.env.PUBLIC_HOST = "test.example.com";
  const app = buildApp();
  const res = await app.inject({ method: "GET", url: "/health" });
  expect(res.json()).toEqual({ ok: true });
  await app.close();
});
