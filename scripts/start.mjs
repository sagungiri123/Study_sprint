import path from "node:path";
import { root, launch, webArguments } from "./processes.mjs";
launch([
  { args: ["apps/api/dist/index.js"] },
  { args: webArguments("start"), cwd: path.join(root, "apps/web") },
]);
