#!/usr/bin/env node
import { spawn, exec } from "node:child_process";
import { setTimeout } from "node:timers/promises";

const PORT = process.env.OPENCLAW_PORT || 18790;
const URL = `http://127.0.0.1:${PORT}`;

// Start the gateway with --auth none
const gateway = spawn(
  "node",
  [
    "scripts/run-node.mjs",
    "gateway",
    "--port",
    String(PORT),
    "--auth",
    "none",
    "--dev",
    "--allow-unconfigured",
  ],
  {
    stdio: "inherit",
    cwd: process.cwd(),
    env: process.env,
  }
);

// Wait a bit for server to start, then open browser
await setTimeout(3000);

// Open browser (cross-platform)
const platform = process.platform;
const openCmd =
  platform === "darwin"
    ? ["open", URL]
    : platform === "win32"
      ? ["cmd", "/c", "start", URL]
      : ["xdg-open", URL];

exec(openCmd.join(" "), (err) => {
  if (err) {
    console.log(`Open ${URL} in your browser`);
  }
});

// Forward exit signals
process.on("SIGINT", () => {
  gateway.kill("SIGINT");
  process.exit(0);
});
process.on("SIGTERM", () => {
  gateway.kill("SIGTERM");
  process.exit(0);
});

gateway.on("exit", (code) => {
  process.exit(code ?? 0);
});
