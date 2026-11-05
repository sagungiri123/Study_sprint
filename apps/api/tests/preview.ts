// Isolated browser-QA server. Never used by the production entry point.
import { createApp } from "../src/app.js";
import {
  testConfig,
  memoryModels,
  fakeGoogle,
  MemoryStorage,
} from "./fixtures.js";
if (process.env.NODE_ENV !== "test")
  throw Error("The fixture server requires NODE_ENV=test.");
const origin = process.env.QA_WEB_ORIGIN || "http://localhost:4173";
const config = {
  ...testConfig(),
  WEB_ORIGIN: origin,
  GOOGLE_REDIRECT_URI: origin + "/api/auth/google/callback",
};
const { models, store } = memoryModels();
const app = createApp({
  config,
  models,
  sessionStore: store,
  google: fakeGoogle(origin),
  storage: new MemoryStorage(),
});
app.listen(4000, "127.0.0.1", () =>
  console.log(
    "Isolated API test fixture ready. Data is discarded when stopped.",
  ),
);
