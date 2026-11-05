import path from "node:path";
import {
  root,
  launch,
  webArguments,
  freePorts,
  printDevBanner,
} from "./processes.mjs";

// Clean up any stale/orphaned processes from previous runs on port 3000 and 4000
freePorts([3000, 4000]);

// Display clear, persistent links in the terminal
printDevBanner("3000", "4000");

launch([
  {
    args: [
      path.join(root, "node_modules/typescript/bin/tsc"),
      "-p",
      "packages/shared/tsconfig.json",
      "--watch",
      "--preserveWatchOutput",
    ],
  },
  {
    args: [
      path.join(root, "node_modules/tsx/dist/cli.mjs"),
      "watch",
      "apps/api/src/index.ts",
    ],
  },
  { args: webArguments("dev"), cwd: path.join(root, "apps/web") },
]);
