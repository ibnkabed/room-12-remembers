// node host/publish.mjs          publish what is committed, numbered <version>.<commits>
// node host/publish.mjs --local  run it on this computer, at http://127.0.0.1:8712/
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url)), local = process.argv.includes("--local");
let number = "local";
if (!local) {
  if (spawnSync("node", ["scripts/stamp.js"], { cwd: root, stdio: "inherit", windowsHide: true }).status) process.exit(1);
  number = JSON.parse(readFileSync(new URL("../public/version.json", import.meta.url), "utf8")).full;
}
const run = spawnSync(`npx wrangler ${local ? "dev --ip 127.0.0.1 --port 8712" : "deploy"} --var VERSION:${number}`, { cwd: root, stdio: "inherit", shell: true, windowsHide: true });
process.exitCode = run.status ?? 1;
