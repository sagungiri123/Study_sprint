import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import MongoStore from "connect-mongo";
import request from "supertest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { randomUUID } from "node:crypto";
import { createModels } from "../src/models.js";
import { createApp } from "../src/app.js";
import { freshWorkspace } from "@studysprint/shared/planner";
import {
  fakeGoogle,
  MemoryStorage,
  fixturePdf,
  testConfig,
} from "./fixtures.js";

test(
  "real MongoDB: users, sessions, workspace revisions and paper ownership",
  { timeout: 120000 },
  async () => {
    const config = testConfig();
    const dbName = "study_sprint_test_" + randomUUID().replaceAll("-", "");
    let temporary: MongoMemoryServer | undefined,
      connection: mongoose.Connection | undefined,
      store: MongoStore | undefined;
    try {
      const uri =
        process.env.MONGODB_TEST_URI ||
        (temporary = await MongoMemoryServer.create()).getUri();
      connection = await mongoose.createConnection(uri, { dbName }).asPromise();
      const models = createModels(connection);
      await Promise.all(Object.values(models).map((m) => m.init()));
      store = MongoStore.create({
        client: connection.getClient(),
        dbName,
        collectionName: "auth_sessions",
      });
      const storage = new MemoryStorage();
      const app = createApp({
        config,
        models,
        sessionStore: store,
        google: fakeGoogle(),
        storage,
      });
      async function login(code: string) {
        const agent = request.agent(app);
        const start = await agent.get("/api/auth/google").expect(302);
        const url = new URL(start.headers.location);
        url.searchParams.set("code", code);
        await agent.get(url.pathname + url.search).expect(302);
        return agent;
      }
      const owner = await login("owner"),
        peer = await login("peer");
      assert.equal(await models.User.countDocuments(), 2);
      const state = freshWorkspace();
      state.sessions.find((s) => s.semester === 4)!.state.topics["os-2-0"] = 2;
      await owner
        .put("/api/planner")
        .set("Origin", config.WEB_ORIGIN)
        .send({ state, revision: 0 })
        .expect(200);
      assert.equal(
        (await owner.get("/api/planner")).body.state.sessions.find(
          (s: any) => s.semester === 4,
        ).state.topics["os-2-0"],
        2,
      );
      assert.equal((await peer.get("/api/planner")).body.state, null);
      const concurrent = await Promise.all([
        owner
          .put("/api/planner")
          .set("Origin", config.WEB_ORIGIN)
          .send({ state, revision: 1 }),
        owner
          .put("/api/planner")
          .set("Origin", config.WEB_ORIGIN)
          .send({ state, revision: 1 }),
      ]);
      assert.deepEqual(concurrent.map((r) => r.status).sort(), [200, 409]);
      const id = randomUUID();
      let upload = owner.post("/api/papers").set("Origin", config.WEB_ORIGIN);
      for (const [key, value] of Object.entries({
        semester: 4,
        title: "Integration paper",
        subjectName: "OS",
        courseCode: "CACS251",
        examYear: "2082 BS",
        paperType: "Regular",
        uploadId: id,
      }))
        upload = upload.field(key, String(value));
      await upload.attach("file", fixturePdf, "paper.pdf").expect(201);
      await owner.get(`/api/papers/${id}/file`).expect(200);
      await peer.get(`/api/papers/${id}/file`).expect(404);
      assert.equal(await models.Paper.countDocuments(), 1);
      assert.ok(
        (await connection.collection("auth_sessions").countDocuments()) > 0,
      );
      await owner
        .post("/api/auth/logout")
        .set("Origin", config.WEB_ORIGIN)
        .expect(204);
      await owner.get("/api/auth/me").expect(401);
    } finally {
      if (connection?.readyState === 1) await connection.dropDatabase();
      if (store) await store.close();
      if (connection) await connection.close();
      if (temporary) await temporary.stop();
    }
  },
);
