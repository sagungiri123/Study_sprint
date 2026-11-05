import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import MongoStore from "connect-mongo";
import { loadConfig } from "./config.js";
import { connectDatabase, closeDatabase } from "./database.js";
import { createModels } from "./models.js";
import { createGoogleProvider } from "./google.js";
import { createCloudinaryStorage } from "./cloudinary.js";
import { createAiService } from "./ai.js";
import { createApp } from "./app.js";
dotenv.config({
  path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.env"),
  quiet: true,
} as Parameters<typeof dotenv.config>[0]);
try {
  const config = loadConfig();
  const connection = await connectDatabase(
    config.MONGODB_URI,
    config.MONGODB_DB,
  );
  const models = createModels(connection);
  await Promise.all(Object.values(models).map((model) => model.init()));
  const store = MongoStore.create({
    client: connection.getClient(),
    dbName: config.MONGODB_DB,
    collectionName: "auth_sessions",
    ttl: 7 * 24 * 60 * 60,
  });
  const app = createApp({
    config,
    models,
    sessionStore: store,
    google: createGoogleProvider(config),
    storage: createCloudinaryStorage(config),
    ai: createAiService(config),
  });
  const server = app.listen(
    config.PORT,
    config.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1",
    () => console.log(`Study Sprint API listening on port ${config.PORT}`),
  );
  for (const signal of ["SIGINT", "SIGTERM"] as const)
    process.once(signal, () => {
      server.close(async () => {
        await store.close();
        await closeDatabase();
        process.exit(0);
      });
      setTimeout(() => process.exit(1), 10000).unref();
    });
} catch (error) {
  console.error(
    error instanceof Error &&
      error.message.startsWith("Configuration required:")
      ? error.message
      : "API startup failed. Check MongoDB connectivity and your local configuration.",
  );
  process.exitCode = 1;
}
