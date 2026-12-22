import { test, expect } from "bun:test";
import { OUTCOMES, outroFor } from "../src/case/outro.ts";
import { saveRecord } from "../src/memory/store.ts";
import { buildApp } from "../src/server/app.ts";
import { escapeXml } from "../src/server/xml.ts";
import type { FastifyInstance } from "fastify";
import { stories, useTempFiles } from "./helpers.ts";

async function dial(app: FastifyInstance, phone: string, sid = "CA" + phone) {
  return app.inject({
    method: "POST",
    url: "/twiml",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    payload:
      "From=" +
      encodeURIComponent(phone) +
      "&CallSid=" +
      encodeURIComponent(sid),
  });
}

test("escapeXml makes text safe for an attribute", function () {
  expect(escapeXml('a & b < c > "d"')).toBe(
    "a &amp; b &lt; c &gt; &quot;d&quot;",
  );
});

test("/twiml briefs the caller, then opens the relay with the suspect's greeting", async function () {
  useTempFiles();
  const app = buildApp();
  const res = await dial(app, "+15550009");
  const first = stories()[0];

  expect(res.statusCode).toBe(200);
  expect(res.headers["content-type"]).toContain("text/xml");
  expect(res.body).toContain("this is the Chief");
  expect(res.body).toContain(escapeXml(first.suspect.opening));
  expect(res.body).toContain('url="wss://test.example.com/ws"');
  expect(res.body).toContain(
    '<Connect action="https://test.example.com/outro">',
  );
  expect(res.body.indexOf("<Say")).toBeLessThan(res.body.indexOf("<Connect "));
  await app.close();
});

test("each new call gets the next story, round robin", async function () {
  useTempFiles();
  const app = buildApp();
  const all = stories();
  for (let i = 0; i < all.length + 1; i += 1) {
    const res = await dial(app, "+1555100" + i);
    const story = all[i % all.length];
    expect(res.body).toContain(escapeXml(story.suspect.opening));
    expect(res.body).toContain(escapeXml(story.briefing.intro));
  }
  await app.close();
});

test("a caller who phones again gets a different story", async function () {
  useTempFiles();
  const app = buildApp();
  const first = await dial(app, "+15550200", "CA1");
  const second = await dial(app, "+15550200", "CA2");
  const openings = stories().map(function (s) {
    return escapeXml(s.suspect.opening);
  });
  const which = function (body: string) {
    return openings.findIndex(function (o) {
      return body.includes(o);
    });
  };
  expect(which(first.body)).not.toBe(which(second.body));
  await app.close();
});

test("a returning caller hears how many cases they closed", async function () {
  useTempFiles();
  saveRecord("+15550300", {
    calls: 2,
    results: [
      {
        caseId: "pier-nine",
        outcome: "solved",
        points: 400,
        rank: "Detective",
      },
    ],
  });
  const app = buildApp();
  const res = await dial(app, "+15550300");
  expect(res.body).toContain("the Chief again");
  expect(res.body).toContain("closed 1 of " + stories().length + " cases");
  await app.close();
});

test("the server refuses to start with a broken stories folder", function () {
  useTempFiles();
  const saved = process.env.CASES_DIR;
  process.env.CASES_DIR = "/tmp/cold-case-no-such-folder";
  expect(function () {
    buildApp();
  }).toThrow("not found");
  if (saved === undefined) delete process.env.CASES_DIR;
  else process.env.CASES_DIR = saved;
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

function summary(caseId: string, outcome = "solved") {
  return {
    caseId,
    outcome,
    points: 470,
    turns: 8,
    files: 3,
    slips: 1,
    rank: "Chief Inspector",
  };
}

test("/outro has the Chief read that story's ending, then hangs up", async function () {
  useTempFiles();
  const app = buildApp();
  for (const s of stories()) {
    const res = await postOutro(app, JSON.stringify(summary(s.id)));
    expect(res.body).toContain(escapeXml(s.endings.solved));
    expect(res.body).toContain("Score: 470");
    expect(res.body).toContain("Chief Inspector");
    expect(res.body).toContain("<Hangup/>");
  }
  await app.close();
});

test("/outro ignores missing, broken, unknown or made-up data", async function () {
  useTempFiles();
  const app = buildApp();
  const hangupOnly = "<Response><Hangup/></Response>";

  expect((await postOutro(app)).body).toContain(hangupOnly);
  expect((await postOutro(app, "not json")).body).toContain(hangupOnly);
  expect(
    (await postOutro(app, JSON.stringify({ outcome: "<script>" }))).body,
  ).toContain(hangupOnly);
  expect(
    (await postOutro(app, JSON.stringify(summary("no-such-story")))).body,
  ).toContain(hangupOnly);

  const sneaky = { ...summary(stories()[0].id), rank: "Emperor <b>" };
  const res = await postOutro(app, JSON.stringify(sneaky));
  expect(res.body).toContain("Rank: Rookie");
  expect(res.body).not.toContain("Emperor");
  await app.close();
});

test("every story has an ending for every outcome, and each mentions the score", function () {
  for (const s of stories())
    for (const outcome of OUTCOMES) {
      const text = outroFor(s, {
        caseId: s.id,
        outcome,
        points: 123,
        turns: 7,
        files: 2,
        slips: 1,
        rank: "Rookie",
      });
      expect(text).toContain(s.endings[outcome]);
      expect(text).toContain("Score: 123");
    }
});

test("/health answers ok", async function () {
  useTempFiles();
  const app = buildApp();
  const res = await app.inject({ method: "GET", url: "/health" });
  expect(res.json()).toEqual({ ok: true });
  await app.close();
});
