import { spawn, execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

export function freePorts(ports) {
  for (const port of ports) {
    try {
      if (process.platform === "win32") {
        const out = execSync(`netstat -ano | findstr :${port}`, {
          encoding: "utf8",
          stdio: ["pipe", "pipe", "ignore"],
        });
        const pids = out
          .split("\n")
          .map((l) => l.trim().split(/\s+/).pop())
          .filter(Boolean);
        for (const pid of pids) {
          if (pid && pid !== String(process.pid) && pid !== "0") {
            try {
              execSync(`taskkill /F /PID ${pid}`, { stdio: "ignore" });
            } catch {}
          }
        }
      } else {
        const out = execSync(`lsof -ti :${port} 2>/dev/null || true`, {
          encoding: "utf8",
        });
        const pids = out.trim().split(/\s+/).filter(Boolean);
        for (const pid of pids) {
          if (pid && pid !== String(process.pid)) {
            try {
              process.kill(Number(pid), "SIGTERM");
            } catch {}
          }
        }
      }
    } catch {}
  }
}

export function printDevBanner(webPort = "3000", apiPort = "4000") {
  const line = "─".repeat(56);
  console.log(`
\x1b[32m┌${line}┐\x1b[0m
\x1b[32m│\x1b[0m  \x1b[1m\x1b[32m🚀 Study Sprint Development Environment\x1b[0m                 \x1b[32m│\x1b[0m
\x1b[32m├${line}┤\x1b[0m
\x1b[32m│\x1b[0m  ➜  \x1b[1mWeb App:\x1b[0m     \x1b[36m\x1b[4mhttp://localhost:${webPort}\x1b[0m                          \x1b[32m│\x1b[0m
\x1b[32m│\x1b[0m  ➜  \x1b[1mAPI Server:\x1b[0m  \x1b[36m\x1b[4mhttp://localhost:${apiPort}\x1b[0m                          \x1b[32m│\x1b[0m
\x1b[32m│\x1b[0m  ➜  \x1b[1mAI Copilot:\x1b[0m  \x1b[33mActive (Groq / Ollama)\x1b[0m                      \x1b[32m│\x1b[0m
\x1b[32m│\x1b[0m                                                          \x1b[32m│\x1b[0m
\x1b[32m│\x1b[0m  \x1b[90mPress Ctrl + C to gracefully stop all services.\x1b[0m         \x1b[32m│\x1b[0m
\x1b[32m└${line}┘\x1b[0m
`);
}

export function launch(commands, { preventClear = true } = {}) {
  const children = commands.map(({ args, cwd = root, env = {} }) => {
    if (!preventClear) {
      return spawn(process.execPath, args, {
        cwd,
        stdio: "inherit",
        env: { ...process.env, ...env },
      });
    }

    const child = spawn(process.execPath, args, {
      cwd,
      stdio: ["inherit", "pipe", "pipe"],
      env: { ...process.env, ...env, FORCE_COLOR: "1" },
    });

    const clean = (data, targetStream) => {
      // Remove clear screen escape sequences: \x1b[2J, \x1b[0f, \x1b[H, \x1bc
      const cleaned = data
        .toString("utf8")
        .replace(/\x1b\[(2J|0f|H)|\x1bc/g, "");
      targetStream.write(cleaned);
    };

    child.stdout.on("data", (chunk) => clean(chunk, process.stdout));
    child.stderr.on("data", (chunk) => clean(chunk, process.stderr));

    return child;
  });

  let stopping = false;
  const stop = (code = 0) => {
    if (stopping) return;
    stopping = true;
    for (const child of children) {
      try {
        child.kill("SIGTERM");
      } catch {}
    }
    setTimeout(() => {
      freePorts([3000, 4000]);
      process.exit(code);
    }, 250).unref();
  };

  for (const child of children) {
    child.on("error", (err) => {
      console.error("Process error:", err.message);
      stop(1);
    });
    child.on("exit", (code) => {
      if (!stopping) {
        if (code !== 0 && code !== null) {
          console.error(`Process exited with code ${code}. Stopping all.`);
        }
        stop(code || 0);
      }
    });
  }

  process.once("SIGINT", () => stop(0));
  process.once("SIGTERM", () => stop(0));
  return children;
}

export function webArguments(mode) {
  const args = process.argv.slice(2);
  const value = (key) => {
    const index = args.indexOf(key);
    return index >= 0 ? args[index + 1] : undefined;
  };
  const port = value("--port") || process.env.WEB_PORT || "3000";
  const host = value("--host") || value("--hostname") || "127.0.0.1";
  return [
    path.join(root, "node_modules/next/dist/bin/next"),
    mode,
    ...(mode === "dev" ? ["--webpack"] : []),
    "--hostname",
    host,
    "--port",
    port,
  ];
}
