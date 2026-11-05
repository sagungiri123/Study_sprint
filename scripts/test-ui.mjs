import { spawn } from "node:child_process";
import { root } from "./processes.mjs";
const child = spawn(
  process.execPath,
  ["--import", "tsx", "--test", "apps/web/tests/planner.test.tsx"],
  {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, TSX_TSCONFIG_PATH: "apps/web/tests/tsconfig.json" },
  },
);
child.on("error", () => {
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
