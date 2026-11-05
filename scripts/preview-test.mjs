// Browser QA with fake identity/storage; this command is never used in production.
import path from "node:path";
import { root, launch, webArguments } from "./processes.mjs";
const args = webArguments(process.env.QA_PRODUCTION === "1" ? "start" : "dev");
const port = args[args.indexOf("--port") + 1];
launch([
  {
    args: [
      path.join(root, "node_modules/tsx/dist/cli.mjs"),
      "apps/api/tests/preview.ts",
    ],
    env: {
      NODE_ENV: "test",
      QA_WEB_ORIGIN: process.env.QA_WEB_ORIGIN || `http://localhost:${port}`,
    },
  },
  { args, cwd: path.join(root, "apps/web") },
]);
