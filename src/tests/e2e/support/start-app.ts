// E2E用のアプリを起動する。DBは毎回作り直し、.env.localの本物のキーは使わない
import { spawn, spawnSync } from "node:child_process";
import { openDb } from "@/lib/db/client";
import { resetDb } from "@/lib/db/seed";

const db = openDb(process.env.APP_DB_PATH);
resetDb(db);
db.close();
const build = spawnSync("npx", ["next", "build"], { stdio: "inherit" });
if (build.status !== 0) process.exit(1);
const app = spawn(
  "node",
  [
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    process.env.PORT!,
  ],
  { stdio: "inherit" },
);
for (const signal of ["SIGTERM", "SIGINT"] as const)
  process.on(signal, () => app.kill(signal));
app.on("exit", (code) => process.exit(code ?? 0));
