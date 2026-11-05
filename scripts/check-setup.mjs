import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { tsImport } from "tsx/esm/api";
import dotenv from "dotenv";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { loadConfig } = await tsImport(
  "../apps/api/src/config.ts",
  import.meta.url,
);
let fileEnv = {};
try {
  fileEnv = dotenv.parse(
    await readFile(path.join(root, "apps/api/.env"), "utf8"),
  );
} catch (error) {
  if (error.code !== "ENOENT") {
    console.error("Could not read apps/api/.env. Check its file permissions.");
    process.exit(1);
  }
  if (!process.env.MONGODB_URI) {
    console.error(
      "Run npm run setup first, or supply the API environment through your host.",
    );
    process.exit(1);
  }
}
try {
  // Use exactly the same schema as API startup; report field names, never values.
  loadConfig({ ...fileEnv, ...process.env });
  console.log(
    "Configuration is valid. This check does not contact external services or print secrets.",
  );
} catch (error) {
  console.error(
    error.message.startsWith("Configuration required:")
      ? error.message
      : "Configuration could not be checked. Review your local settings.",
  );
  process.exitCode = 1;
}
