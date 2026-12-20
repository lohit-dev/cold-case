import { test, expect } from "bun:test";
import { saveRecord } from "../src/memory/store.ts";
import { buildApp } from "../src/server/app.ts";
import { OUTCOMES, outroFor } from "../src/case/outro.ts";
import { escapeXml } from "../src/server/xml.ts";
import type { FastifyInstance } from "fastify";
import type { Outcome } from "../src/types.ts";

test("escapeXml makes text safe for an attribute", function () {
  expect(escapeXml('a & b < c > "d"')).toBe(
    "a &amp; b &lt; c &gt; &quot;d&quot;",
  );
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
  expect(res.body.indexOf("<Say")).toBeLessThan(res.body.indexOf("<Connect "));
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

test("the relay session hands off to /outro when it ends", async function () {
  process.env.PUBLIC_HOST = "test.example.com";
  process.env.MEMORY_FILE = "/tmp/cold-case-twiml-test/action.json";
  const app = buildApp();
  const res = await app.inject({
    method: "POST",
    url: "/twiml",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    payload: "From=%2B15550012",
  });
  expect(res.body).toContain(
    '<Connect action="https://test.example.com/outro">',
  );
  await app.close();
});

async function postOutro(app: FastifyInstance, handoffData?: string) {
  const payload =
    handoffData === undefined
      ? ""
      : "HandoffData=" + encodeURIComponent(handoffData);
  return app.inject({
    method: "POST",
    url: "/outro",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    payload,
  });
}

test("/outro has the Chief read the result, then hangs up", async function () {
  process.env.PUBLIC_HOST = "test.example.com";
  const app = buildApp();
  const summary = {
    outcome: "solved",
    points: 470,
    turns: 8,
    files: 3,
    rank: "Chief Inspector",
  };
  const res = await postOutro(app, JSON.stringify(summary));

  expect(res.body).toContain("<Say");
  expect(res.body).toContain("Score: 470");
  expect(res.body).toContain("Chief Inspector");
  expect(res.body).toContain("<Hangup/>");
  await app.close();
});

test("/outro ignores missing, broken or made-up data", async function () {
  process.env.PUBLIC_HOST = "test.example.com";
  const app = buildApp();
  const hangupOnly = "<Response><Hangup/></Response>";

  expect((await postOutro(app)).body).toContain(hangupOnly);
  expect((await postOutro(app, "not json")).body).toContain(hangupOnly);
  expect(
    (await postOutro(app, JSON.stringify({ outcome: "<script>" }))).body,
  ).toContain(hangupOnly);

  const sneaky = {
    outcome: "solved",
    points: 1,
    turns: 1,
    files: 1,
    rank: "Emperor <b>",
  };
  const res = await postOutro(app, JSON.stringify(sneaky));
  expect(res.body).toContain("Rank: Rookie");
  expect(res.body).not.toContain("Emperor");
  await app.close();
});

test("every outcome has a Chief ending that mentions the score", function () {
  for (const outcome of OUTCOMES as Outcome[]) {
    const text = outroFor({
      outcome,
      points: 123,
      turns: 7,
      files: 2,
      rank: "Rookie",
    });
    expect(text).toContain("Score: 123");
  }
});

test("/health answers ok", async function () {
  process.env.PUBLIC_HOST = "test.example.com";
  const app = buildApp();
  const res = await app.inject({ method: "GET", url: "/health" });
  expect(res.json()).toEqual({ ok: true });
  await app.close();
});
