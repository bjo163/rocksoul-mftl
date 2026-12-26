import { spawn } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const isWin = process.platform === "win32";
const npmCmd = isWin ? "npm.cmd" : "npm";

function runSyncStep(label, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(npmCmd, args, { cwd: root, stdio: "inherit", shell: isWin });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${label} exited with code ${code}`));
    });
    child.on("error", reject);
  });
}

function prefixStream(stream, label, target) {
  let buffer = "";
  stream.on("data", (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      target.write(`${label} ${line}\n`);
    }
  });
  stream.on("end", () => {
    if (buffer) target.write(`${label} ${buffer}\n`);
  });
}

await runSyncStep("index", ["run", "index"]);

const api = spawn(process.execPath, [path.join(root, "apps/admin-api/src/server.mjs")], {
  cwd: root,
  stdio: ["ignore", "pipe", "pipe"],
  env: {
    ...process.env,
    MFTL_ADMIN_CORS_ORIGINS: process.env.MFTL_ADMIN_CORS_ORIGINS || "http://localhost:5173,http://127.0.0.1:5173",
  },
});

const web = spawn(npmCmd, ["--workspace", "@mftl/web", "run", "dev"], {
  cwd: root,
  stdio: ["ignore", "pipe", "pipe"],
  shell: isWin,
  env: {
    ...process.env,
    VITE_ADMIN_API_BASE: process.env.VITE_ADMIN_API_BASE || "http://127.0.0.1:8787",
  },
});

prefixStream(api.stdout, "[api]", process.stdout);
prefixStream(api.stderr, "[api]", process.stderr);
prefixStream(web.stdout, "[web]", process.stdout);
prefixStream(web.stderr, "[web]", process.stderr);

let shuttingDown = false;
function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (!api.killed) api.kill("SIGTERM");
  if (!web.killed) web.kill("SIGTERM");
  setTimeout(() => process.exit(code), 250);
}

api.on("exit", (code) => {
  if (!shuttingDown) {
    console.error(`[api] exited unexpectedly (${code ?? 0})`);
    shutdown(code ?? 1);
  }
});
web.on("exit", (code) => {
  if (!shuttingDown) {
    console.error(`[web] exited unexpectedly (${code ?? 0})`);
    shutdown(code ?? 1);
  }
});

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
