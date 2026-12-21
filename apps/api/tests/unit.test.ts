import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { OAuth2Client } from "google-auth-library";
import { v2 as cloudinary } from "cloudinary";
import { Writable } from "node:stream";
import {
  freshWorkspace,
  activeSession,
  suggestBlocks,
  DEFAULT_TARGET,
  subjectTarget,
} from "@studysprint/shared/planner";
import { decodeWorkspace } from "@studysprint/shared/validation";
import { inspectPaper, contentDisposition } from "@studysprint/shared/papers";
import { createApp } from "../src/app.js";
import { createModels } from "../src/models.js";
import { createGoogleProvider } from "../src/google.js";
import { createCloudinaryStorage } from "../src/cloudinary.js";
import { loadConfig } from "../src/config.js";
import { createAiService } from "../src/ai.js";
import {
  memoryModels,
  MemoryStorage,
  fakeGoogle,
  fixturePdf,
  testConfig,
  FakeAi,
} from "./fixtures.js";
function context(customAi?: FakeAi) {
  const config = testConfig(),
    data = memoryModels(),
    storage = new MemoryStorage(),
    ai = customAi ?? new FakeAi();
  const app = createApp({
    config,
    models: data.models,
    sessionStore: data.store,
    storage,
    google: fakeGoogle(),
    ai,
  });
  return { config, data, storage, app, ai };
}
async function signIn(app: ReturnType<typeof createApp>, code = "owner") {
  const agent = request.agent(app);
  const start = await agent.get("/api/auth/google").expect(302);
  const callback = new URL(start.headers.location);
  callback.searchParams.set("code", code);
  const result = await agent
    .get(callback.pathname + callback.search)
    .expect(302);
  return { agent, result, callback };
}
const origin = "http://localhost:3000";
const metadata = {
  semester: 4,
  title: "Operating System paper",
  subjectName: "Operating System",
  courseCode: "CACS251",
  examYear: "2082 BS",
  paperType: "Regular",
};
function upload(
  agent: any,
  id: string,
  filename = "paper.pdf",
  bytes = fixturePdf,
  extra = {},
) {
  let req = agent.post("/api/papers").set("Origin", origin);
  for (const [key, value] of Object.entries({ ...metadata, ...extra }))
    req = req.field(key, String(value));
  return req.field("uploadId", id).attach("file", bytes, filename);
}

test("production configuration requires HTTPS and an explicit allowed Google account", () => {
  const c = testConfig();
  assert.throws(
    () =>
      loadConfig({
        ...c,
        NODE_ENV: "production",
        ALLOWED_GOOGLE_EMAILS: c.ALLOWED_GOOGLE_EMAILS.join(","),
      } as any),
    /HTTPS/,
  );
  assert.throws(
    () => loadConfig({ ...c, ALLOWED_GOOGLE_EMAILS: "" } as any),
    /ALLOWED_GOOGLE_EMAILS/,
  );
});
test("Google authorization uses state, nonce and a PKCE challenge; ID-token nonce is verified", async (t) => {
  const config = testConfig(),
    provider = createGoogleProvider(config),
    flow = {
      state: "state",
      nonce: "nonce",
      verifier: "a".repeat(64),
      createdAt: Date.now(),
    };
  const url = new URL(provider.authorizationUrl(flow));
  assert.equal(url.hostname, "accounts.google.com");
  assert.equal(url.searchParams.get("state"), "state");
  assert.equal(url.searchParams.get("nonce"), "nonce");
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.ok(url.searchParams.get("code_challenge"));
  t.mock.method(OAuth2Client.prototype, "getToken", async () => ({
    tokens: { id_token: "test-token" },
  }));
  let nonce = "wrong";
  t.mock.method(OAuth2Client.prototype, "verifyIdToken", async () => ({
    getPayload: () => ({
      sub: "google-id",
      email: "owner@example.test",
      email_verified: true,
      name: "Owner",
      nonce,
    }),
  }));
  await assert.rejects(
    () => provider.verify("code", flow),
    /Invalid Google identity/,
  );
  nonce = "nonce";
  assert.equal(
    (await provider.verify("code", flow)).email,
    "owner@example.test",
  );
});
test("Mongoose models validate planner workspaces and private Cloudinary asset types", async () => {
  const connection = mongoose.createConnection(),
    models = createModels(connection);
  await new models.Planner({
    userId: new mongoose.Types.ObjectId(),
    state: freshWorkspace(),
    revision: 1,
    updatedAt: new Date(),
  }).validate();
  await assert.rejects(
    new models.Planner({
      userId: new mongoose.Types.ObjectId(),
      state: { version: 2 },
      revision: 1,
      updatedAt: new Date(),
    }).validate(),
  );
  await assert.rejects(
    new models.Paper({
      _id: crypto.randomUUID(),
      ...metadata,
      userId: new mongoose.Types.ObjectId(),
      filename: "paper.pdf",
      contentType: "application/pdf",
      size: 12,
      createdAt: new Date(),
      cloudinary: {
        assetId: "x",
        publicId: "x",
        resourceType: "raw",
        deliveryType: "upload",
      },
    }).validate(),
  );
  await connection.close();
});
test("anonymous requests and forged ChatGPT identity headers cannot access the new API", async () => {
  const { app } = context();
  await request(app)
    .get("/api/planner")
    .set("oai-authenticated-user-id", "forged")
    .set("oai-authenticated-user-email", "forged@example.test")
    .expect(401);
  await request(app).get("/api/papers?semester=4").expect(401);
});
test("first approved Google login creates an account and keeps the session cookie HttpOnly", async () => {
  const { app, data } = context(),
    { agent, result } = await signIn(app);
  assert.equal(result.headers.location, origin + "/");
  assert.ok(
    result.headers["set-cookie"].some(
      (s: string) => s.includes("HttpOnly") && s.includes("SameSite=Lax"),
    ),
  );
  const me = await agent.get("/api/auth/me").expect(200);
  assert.equal(me.body.user.email, "owner@example.test");
  assert.equal(data.users.size, 1);
  assert.equal(typeof me.body.user.id, "string");
});
test("invalid OAuth state, cancellation, blocked accounts and replay fail safely", async () => {
  const { app } = context();
  const agent = request.agent(app);
  let start = await agent.get("/api/auth/google").expect(302),
    callback = new URL(start.headers.location);
  callback.searchParams.set("state", "😀".repeat(43));
  const bad = await agent.get(callback.pathname + callback.search).expect(302);
  assert.match(bad.headers.location, /invalid_state/);
  await agent.get("/api/auth/me").expect(401);
  const denied = await signIn(app, "outsider");
  assert.match(denied.result.headers.location, /account_not_allowed/);
  await denied.agent.get("/api/auth/me").expect(401);
  const allowed = await signIn(app);
  const replay = await allowed.agent
    .get(allowed.callback.pathname + allowed.callback.search)
    .expect(302);
  assert.match(replay.headers.location, /invalid_state/);

  // Mismatched forwarded host redirects to canonical WEB_ORIGIN before setting OAuth cookie
  const mismatch = await request(app)
    .get("/api/auth/google")
    .set("x-forwarded-host", "127.0.0.1:3000")
    .expect(302);
  assert.equal(mismatch.headers.location, `${origin}/api/auth/google`);

  // Starting a second OAuth flow (e.g. double click / second tab) keeps the first flow valid, while still blocking replay
  const multi = request.agent(app);
  const firstStart = await multi.get("/api/auth/google").expect(302);
  await multi.get("/api/auth/google").expect(302);
  const firstCallback = new URL(firstStart.headers.location);
  const firstRes = await multi
    .get(firstCallback.pathname + firstCallback.search)
    .expect(302);
  assert.equal(firstRes.headers.location, origin + "/");
  const firstReplay = await multi
    .get(firstCallback.pathname + firstCallback.search)
    .expect(302);
  assert.match(firstReplay.headers.location, /invalid_state/);
});
test("planner state persists per user and stale revisions are rejected", async () => {
  const { app } = context(),
    { agent } = await signIn(app),
    peer = await signIn(app, "peer");
  const state = freshWorkspace();
  const session = state.sessions.find((s) => s.semester === 4)!;
  session.state.topics["os-2-0"] = 2;
  await agent
    .put("/api/planner")
    .set("Origin", origin)
    .send({ state, revision: 0 })
    .expect(200);
  const loaded = await agent.get("/api/planner").expect(200);
  const loadedSession = loaded.body.state.sessions.find(
    (s: any) => s.semester === 4,
  );
  assert.equal(loadedSession.state.topics["os-2-0"], 2);
  assert.equal((await peer.agent.get("/api/planner")).body.state, null);
  await agent
    .put("/api/planner")
    .set("Origin", origin)
    .send({ state, revision: 0 })
    .expect(409);
  await agent
    .put("/api/planner")
    .set("Origin", "https://untrusted.test")
    .send({ state, revision: 1 })
    .expect(403);
});
test("legacy study-plan backups import without losing readiness or exam dates", () => {
  const w = freshWorkspace(),
    state = activeSession(w).state,
    { subjects, ...legacy } = state;
  legacy.topics["os-2-0"] = 2;
  const upgraded = decodeWorkspace({ ...legacy, version: 1 });
  const sem4 = upgraded.sessions.find((s) => s.semester === 4)!;
  assert.equal(sem4.state.topics["os-2-0"], 2);
  assert.equal(sem4.state.dates.os, "2026-11-26");
  assert.equal(
    suggestBlocks("2026-10-30", state).reduce((n, b) => n + b.minutes, 0),
    240,
  );
});
test("workspace supports planning for all semesters 1 through 8", () => {
  const w = freshWorkspace();
  assert.equal(w.sessions.length, 8);
  for (let sem = 1; sem <= 8; sem++) {
    const s = w.sessions.find((x) => x.semester === sem);
    assert.ok(s, `Semester ${sem} session must exist`);
    assert.equal(s.id, `semester-${sem}`);
  }
});
test("subject targets can be customized, validated and reset to default", () => {
  const w = freshWorkspace();
  const session = activeSession(w);
  assert.equal(subjectTarget("os", session.state), DEFAULT_TARGET);

  // Set custom target for os
  session.state.targets = { os: 52 };
  assert.equal(subjectTarget("os", session.state), 52);
  assert.equal(subjectTarget("nm", session.state), DEFAULT_TARGET);

  // Decodes valid custom targets
  const decoded = decodeWorkspace(w);
  const decodedSession = activeSession(decoded);
  assert.equal(decodedSession.state.targets?.os, 52);

  // Reset target removes custom value or reverts to default
  delete decodedSession.state.targets?.os;
  assert.equal(subjectTarget("os", decodedSession.state), DEFAULT_TARGET);

  // Invalid targets (< 1 or > 60 or non-existent subject) fail validation
  assert.throws(() => {
    decodeWorkspace({
      ...w,
      sessions: w.sessions.map((s) =>
        s.id === w.activeSessionId
          ? { ...s, state: { ...s.state, targets: { os: 65 } } }
          : s,
      ),
    });
  });
});
test("paper uploads, private downloads and labels work with authenticated sessions", async () => {
  const { app, storage } = context(),
    { agent } = await signIn(app),
    id = crypto.randomUUID();
  const saved = await upload(agent, id).expect(201);
  assert.ok(!saved.body.paper.cloudinary);
  assert.ok(!saved.body.paper.userId);
  assert.equal(storage.files.size, 1);
  const retried = await upload(agent, id).expect(200);
  assert.equal(retried.body.paper.id, id);
  assert.equal(storage.files.size, 1);
  const listed = await agent.get("/api/papers?semester=4&q=2082").expect(200);
  assert.equal(listed.body.papers.length, 1);
  const file = await agent
    .get(`/api/papers/${id}/file`)
    .buffer(true)
    .expect(200);
  assert.equal(file.headers["content-type"], "application/pdf");
  assert.equal(Number(file.headers["content-length"]), fixturePdf.length);
  await agent
    .get(`/api/papers/${id}/file?download=1`)
    .expect("Content-Disposition", /^attachment;/)
    .expect(200);
});
test("foreign ownership, trash access and invalid upload content are rejected", async () => {
  const { app } = context(),
    { agent } = await signIn(app),
    peer = await signIn(app, "peer"),
    id = crypto.randomUUID();
  await upload(agent, id).expect(201);
  await peer.agent.get(`/api/papers/${id}/file`).expect(404);
  await peer.agent
    .patch(`/api/papers/${id}`)
    .set("Origin", origin)
    .send({ action: "trash" })
    .expect(404);
  await agent
    .patch(`/api/papers/${id}`)
    .set("Origin", origin)
    .send({ action: "trash" })
    .expect(200);
  await agent.get(`/api/papers/${id}/file`).expect(404);
  assert.equal(
    (await agent.get("/api/papers?semester=4&trash=1")).body.papers.length,
    1,
  );
  await agent
    .patch(`/api/papers/${id}`)
    .set("Origin", origin)
    .send({ action: "restore" })
    .expect(200);
  await agent.get(`/api/papers/${id}/file`).expect(200);
  await upload(
    agent,
    crypto.randomUUID(),
    "bad.pdf",
    Buffer.from("<html>wrong content</html>"),
  ).expect(415);
  await upload(agent, crypto.randomUUID(), "bad.png").expect(415);
  await upload(agent, crypto.randomUUID(), "paper.pdf", fixturePdf, {
    semester: 9,
  }).expect(400);
});
test("concurrent upload retries clean up only unused Cloudinary objects", async () => {
  const { app, storage } = context(),
    { agent } = await signIn(app),
    id = crypto.randomUUID();
  const results = await Promise.all([upload(agent, id), upload(agent, id)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 201]);
  assert.equal(storage.files.size, 1);
  await agent.get(`/api/papers/${id}/file`).expect(200);
});
test("paper metadata can move between semesters and logout revokes the session", async () => {
  const { app } = context(),
    { agent } = await signIn(app),
    id = crypto.randomUUID();
  await upload(agent, id).expect(201);
  await agent
    .patch(`/api/papers/${id}`)
    .set("Origin", origin)
    .send({
      action: "edit",
      metadata: { ...metadata, semester: 8, title: "Moved paper" },
    })
    .expect(200);
  assert.equal(
    (await agent.get("/api/papers?semester=4")).body.papers.length,
    0,
  );
  assert.equal(
    (await agent.get("/api/papers?semester=8")).body.papers[0].title,
    "Moved paper",
  );
  await agent.post("/api/auth/logout").set("Origin", origin).expect(204);
  await agent.get("/api/auth/me").expect(401);
});
test("file sniffing and safe download filenames retain upload validation", () => {
  assert.equal(
    inspectPaper(fixturePdf, "paper.pdf").contentType,
    "application/pdf",
  );
  assert.throws(() => inspectPaper(Buffer.from("<svg/>"), "x.svg"));
  assert.ok(!/[\r\n]/.test(contentDisposition("test\r\n.pdf", true)));
});

test("Cloudinary uploads are authenticated raw assets and signed downloads stay server-side", async (t) => {
  let uploadOptions: any;
  let uploaded = Buffer.alloc(0);
  let requested: URL | undefined;
  t.mock.method(
    cloudinary.uploader,
    "upload_stream",
    (options: any, callback: any) => {
      uploadOptions = options;
      return new Writable({
        write(chunk, _encoding, done) {
          uploaded = Buffer.concat([uploaded, chunk]);
          done();
        },
        final(done) {
          callback(undefined, {
            resource_type: "raw",
            type: "authenticated",
            asset_id: "private-asset",
            public_id: options.public_id,
          });
          done();
        },
      });
    },
  );
  t.mock.method(globalThis, "fetch", async (input: any) => {
    requested = new URL(String(input));
    return new Response(new Uint8Array(fixturePdf), {
      headers: { "content-length": String(fixturePdf.length) },
    });
  });
  const destroy = t.mock.method(cloudinary.uploader, "destroy", async () => ({
    result: "ok",
  }));
  const storage = createCloudinaryStorage(testConfig()),
    asset = await storage.save(fixturePdf, "pdf", "owner", crypto.randomUUID());
  assert.equal(uploadOptions.resource_type, "raw");
  assert.equal(uploadOptions.type, "authenticated");
  assert.equal(uploadOptions.overwrite, false);
  assert.match(asset.publicId, /\.pdf$/);
  assert.deepEqual(uploaded, fixturePdf);
  const file = await storage.open(asset),
    chunks = [];
  for await (const chunk of file.stream) chunks.push(Buffer.from(chunk));
  assert.deepEqual(Buffer.concat(chunks), fixturePdf);
  assert.equal(requested?.hostname, "api.cloudinary.com");
  assert.match(requested!.pathname, /\/asset\/download$/);
  assert.equal(requested!.searchParams.get("asset_id"), asset.assetId);
  assert.ok(requested!.searchParams.get("signature"));
  assert.ok(!requested!.search.includes(testConfig().CLOUDINARY_API_SECRET));
  assert.equal(
    Number(requested!.searchParams.get("expires_at")) -
      Number(requested!.searchParams.get("timestamp")),
    60,
  );
  await storage.remove(asset);
  assert.deepEqual(destroy.mock.calls[0].arguments[1], {
    resource_type: "raw",
    type: "authenticated",
    invalidate: true,
  });
});
test("oversize uploads return 413 without saving an asset", async () => {
  const { app, storage } = context(),
    { agent } = await signIn(app);
  const bytes = Buffer.alloc(20 * 1024 * 1024 + 1);
  fixturePdf.copy(bytes);
  await upload(agent, crypto.randomUUID(), "large.pdf", bytes).expect(413);
  assert.equal(storage.files.size, 0);
});

test("AI status endpoint reports configuration status and provider", async () => {
  const { app, ai } = context();
  const unauth = request(app);
  await unauth.get("/api/ai/status").expect(401);

  const { agent } = await signIn(app);
  const res = await agent.get("/api/ai/status").expect(200);
  assert.equal(res.body.configured, true);
  assert.equal(res.body.provider, "groq");

  ai.configured = false;
  const resDisabled = await agent.get("/api/ai/status").expect(200);
  assert.equal(resDisabled.body.configured, false);
});

test("AI chat streams responses with planner context and SSE formatting", async () => {
  const { app, ai, config } = context();
  const { agent } = await signIn(app);

  const res = await agent
    .post("/api/ai/chat")
    .set("Origin", config.WEB_ORIGIN)
    .send({
      messages: [{ role: "user", content: "What should I focus on for OS?" }],
      context: { activeTab: "syllabus" },
    })
    .expect(200);

  assert.equal(res.headers["content-type"], "text/event-stream; charset=utf-8");
  assert.ok(res.text.includes('data: {"text":"Hello! "}'));
  assert.ok(res.text.includes('data: {"text":"Here is your study advice."}'));
  assert.ok(res.text.includes("data: [DONE]"));

  assert.equal(ai.messagesReceived.length, 1);
  const receivedMessages = ai.messagesReceived[0];
  assert.equal(receivedMessages[0].role, "system");
  assert.equal(receivedMessages[1].role, "user");
  assert.equal(receivedMessages[1].content, "What should I focus on for OS?");
});

test("AI chat fails safely when unconfigured or input is invalid", async () => {
  const customAi = new FakeAi();
  customAi.configured = false;
  const { app, config } = context(customAi);
  const { agent } = await signIn(app);

  const unconfiguredRes = await agent
    .post("/api/ai/chat")
    .set("Origin", config.WEB_ORIGIN)
    .send({
      messages: [{ role: "user", content: "Help me" }],
    })
    .expect(503);
  assert.ok(unconfiguredRes.body.error.includes("not configured"));

  await agent
    .post("/api/ai/chat")
    .set("Origin", config.WEB_ORIGIN)
    .send({ messages: [] })
    .expect(400);

  await agent
    .post("/api/ai/chat")
    .set("Origin", "http://evil-attacker.test")
    .send({ messages: [{ role: "user", content: "hi" }] })
    .expect(403);
});

test("AiService built-in system prompt formatting and offline handling", () => {
  const config = testConfig();
  config.AI_PROVIDER = "disabled";
  const disabledAi = createAiService(config);
  assert.equal(disabledAi.isConfigured(), false);
  assert.equal(disabledAi.providerName, "disabled");

  const prompt = disabledAi.buildSystemPrompt({
    activeSemester: 4,
    sessionName: "Spring 2026",
    activeTab: "today",
    subjects: [
      {
        name: "Operating System",
        code: "CACS251",
        short: "OS",
        examDate: "2026-11-26",
        daysRemaining: 10,
        totalTopics: 18,
        readyTopics: 5,
        revisingTopics: 3,
        unreadTopics: 10,
        lowReadinessTopics: ["Deadlocks [Unread]", "Paging [Revising]"],
      },
    ],
    recentPapers: [
      {
        title: "2080 Board Paper",
        subjectName: "Operating System",
        courseCode: "CACS251",
        examYear: "2080 BS",
        paperType: "Board Exam",
      },
    ],
  });

  assert.ok(prompt.includes("Active Semester: Semester 4"));
  assert.ok(prompt.includes("Spring 2026"));
  assert.ok(prompt.includes("Operating System (CACS251)"));
  assert.ok(prompt.includes("10 days remaining"));
  assert.ok(prompt.includes("5/18 ready"));
  assert.ok(prompt.includes("Deadlocks [Unread]"));
  assert.ok(prompt.includes("2080 Board Paper"));
  assert.ok(prompt.includes('"today" tab'));
});

test("paper multimodal analysis endpoint inspects stored paper and returns analysis", async () => {
  const { app, config } = context();
  const { agent } = await signIn(app);

  const paperId = crypto.randomUUID();
  await upload(agent, paperId, "os-2080.pdf", fixturePdf, {
    semester: "4",
    title: "Operating Systems 2080",
    subjectName: "Operating System",
    courseCode: "CACS251",
    examYear: "2080 BS",
    paperType: "Regular",
  }).expect(201);

  const res = await agent
    .post(`/api/ai/papers/${paperId}/analyze`)
    .set("Origin", config.WEB_ORIGIN)
    .expect(200);

  assert.ok(res.body.analysis);
  assert.equal(res.body.analysis.difficulty, "Moderate");
  assert.deepEqual(res.body.analysis.highYieldTopics, [
    "Process Synchronization",
    "Deadlocks",
  ]);
  assert.equal(res.body.analysis.keyQuestions[0].marks, 10);

  // Nonexistent paper returns 404
  await agent
    .post(`/api/ai/papers/${crypto.randomUUID()}/analyze`)
    .set("Origin", config.WEB_ORIGIN)
    .expect(404);
});

test("suggest-plan endpoint returns structured study schedule", async () => {
  const { app, config } = context();
  const { agent } = await signIn(app);

  const res = await agent
    .post("/api/ai/suggest-plan")
    .set("Origin", config.WEB_ORIGIN)
    .send({
      availableMinutes: 180,
      targetDate: "2026-11-20",
    })
    .expect(200);

  assert.ok(res.body.plan);
  assert.equal(res.body.plan.summary, "Planned study session");
  assert.equal(res.body.plan.blocks.length, 1);
  assert.equal(res.body.plan.blocks[0].kind, "Learn");
});

test("AI chat automatically hydrates uploaded past papers, syllabus documents, and active semester syllabus", async () => {
  const { app, ai, config, data } = context();
  const { agent } = await signIn(app);

  // Save a v2 workspace with active semester 4 subjects & units
  const ws = freshWorkspace();
  await agent
    .put("/api/planner")
    .set("Origin", config.WEB_ORIGIN)
    .send({ state: ws, revision: 0 })
    .expect(200);

  // Upload a past paper PDF, a syllabus PDF, and a PNG scan
  const paperPdf = Buffer.from(
    "%PDF-1.4\nBT (Q1. Explain Banker Algorithm and Deadlocks) Tj ET\n%%EOF",
  );
  const paperId = crypto.randomUUID();
  await upload(agent, paperId, "os-2081.pdf", paperPdf, {
    semester: "4",
    title: "OS 2081 Board Paper",
    subjectName: "Operating System",
    courseCode: "CACS251",
    examYear: "2081 BS",
    paperType: "Regular",
  }).expect(201);

  const syllabusId = crypto.randomUUID();
  await upload(agent, syllabusId, "os-syllabus.pdf", paperPdf, {
    semester: "4",
    title: "OS Official Syllabus",
    subjectName: "Operating System",
    courseCode: "CACS251",
    examYear: "",
    paperType: "Syllabus",
  }).expect(201);

  const pngBytes = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00,
  ]);
  const scanId = crypto.randomUUID();
  await upload(agent, scanId, "os-scan.png", pngBytes, {
    semester: "4",
    title: "OS 2080 Scan",
    subjectName: "Operating System",
    courseCode: "CACS251",
    examYear: "2080 BS",
    paperType: "Regular",
  }).expect(201);

  // Asking the chat agent to summarize injects PDF text directly (0 extra LLM calls) and auto-analyzes uncached image scan
  const chatRes = await agent
    .post("/api/ai/chat")
    .set("Origin", config.WEB_ORIGIN)
    .send({
      messages: [
        {
          role: "user",
          content: "Summarize my uploaded past papers and syllabus",
        },
      ],
      context: { activeTab: "papers" },
    })
    .expect(200);

  assert.ok(chatRes.text.includes("data: [DONE]"));
  assert.deepEqual(ai.analyzedPapers, ["OS 2080 Scan"]);
  assert.equal(ai.lastContext?.activeSemester, 4);
  assert.ok(
    (ai.lastContext?.subjects?.length || 0) > 0 &&
      (ai.lastContext?.subjects?.[0]?.units?.length || 0) > 0,
  );
  const systemMsg = ai.messagesReceived[0][0].content as string;
  assert.ok(systemMsg.includes("OS 2081 Board Paper"));
  assert.ok(systemMsg.includes("OS Official Syllabus"));
  assert.ok(systemMsg.includes("Analyzed OS 2080 Scan"));
  assert.ok(systemMsg.includes("Q1. Explain Banker Algorithm and Deadlocks"));
  assert.ok(systemMsg.includes("Operating System"));

  // Cached image analysis is persisted in Paper record so a second chat turn does not re-analyze
  const storedScan = data.papers.get(scanId);
  assert.equal(storedScan?.aiAnalysis?.summary, "Analyzed OS 2080 Scan");
  await agent
    .post("/api/ai/chat")
    .set("Origin", config.WEB_ORIGIN)
    .send({
      messages: [{ role: "user", content: "Summarize my past papers again" }],
    })
    .expect(200);
  assert.equal(ai.analyzedPapers.length, 1);

  // Extract-syllabus endpoint parses stored syllabus document directly
  const sylRes = await agent
    .post(`/api/ai/papers/${syllabusId}/extract-syllabus`)
    .set("Origin", config.WEB_ORIGIN)
    .expect(200);
  assert.equal(sylRes.body.syllabus.subjectName, "Operating System");
  assert.equal(sylRes.body.syllabus.units[0].title, "Unit 1: Process Management");
});

test("Groq AI service automatically falls back to another model on 429 rate limit", async (t) => {
  const ai = createAiService(testConfig());
  const requestedModels: string[] = [];
  t.mock.method(globalThis, "fetch", async (input: any, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith("/models")) {
      return new Response(
        JSON.stringify({
          data: [
            { id: "qwen/qwen3.8-27b", active: true },
            { id: "llama-3.1-8b-instant", active: true },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    const body = JSON.parse(String(init?.body || "{}"));
    requestedModels.push(body.model);
    if (body.model === "qwen/qwen3.8-27b") {
      return new Response(
        JSON.stringify({
          error: {
            message: "Rate limit reached",
            code: "rate_limit_exceeded",
          },
        }),
        { status: 429, headers: { "content-type": "application/json" } },
      );
    }
    return new Response(
      'data: {"choices":[{"delta":{"content":"Fallback OK"}}]}\n\ndata: [DONE]\n\n',
      { status: 200, headers: { "content-type": "text/event-stream" } },
    );
  });

  const chunks: string[] = [];
  await ai.streamChat([{ role: "user", content: "Summarize" }], (c) =>
    chunks.push(c),
  );
  assert.deepEqual(requestedModels, [
    "qwen/qwen3.8-27b",
    "llama-3.1-8b-instant",
  ]);
  assert.equal(chunks.join(""), "Fallback OK");
});
