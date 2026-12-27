// The build number: <version>.<number of commits>, from committed code only. Run before every publish.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("..", import.meta.url);
const git = (...a) => execFileSync("git", a, { cwd: root, encoding: "utf8" }).trim();
if (git("status", "--porcelain")) { console.error("Commit first: a build number stands for committed code."); process.exit(1); }
const { version } = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));
const build = Number(git("rev-list", "--count", "HEAD"));
const stamp = { version, build, full: `${version}.${build}`, commit: git("rev-parse", "--short", "HEAD") };
writeFileSync(new URL("public/version.json", root), JSON.stringify(stamp) + "\n");
console.log(stamp.full);
