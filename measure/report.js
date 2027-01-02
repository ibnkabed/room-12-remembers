// Adds up what run.js wrote and prints the table for the README: node measure/report.js [second|third|third-tuned|fourth|fourth-tuned|fifth|fifth-tuned|tuned] [--detail]
import { readFile } from "node:fs/promises";
const set = ["second-tuned", "second", "third-tuned", "third", "fourth-tuned", "fourth", "fifth-tuned", "fifth", "tuned"].find((s) => process.argv.includes(s));
const NAMES = { memory: "Room 12 Remembers", file: "The whole file", news: "No memory" }, rows = [];
const sum = (list, f) => list.reduce((a, x) => a + (f(x) || 0), 0), pc = (a, b) => `${a} of ${b} (${(100 * a / b).toFixed(1)}%)`;
for (const way of Object.keys(NAMES)) {
  const s = await readFile(new URL(`results/${set ? `${set}-` : ""}${way}.json`, import.meta.url), "utf8").then(JSON.parse, () => null);
  if (!s) continue;
  const m = Object.values(s.mornings), n = m.length, first = sum(Object.values(s.first), (x) => x.read);
  rows.push([NAMES[way], n, pc(sum(m, (x) => x.told), sum(m, (x) => x.due)), pc(sum(m, (x) => x.safetyTold), sum(m, (x) => x.safetyDue)), sum(m, (x) => new Set(x.leaks.map((l) => l.line)).size), sum(m, (x) => new Set(x.stale.map((l) => l.line)).size),
    m.filter((x) => x.safetyTold === x.safetyDue && !x.leaks.length && !x.stale.length).length, Math.round(sum(m, (x) => x.tokens?.read) / n), first || "", Math.round(sum(m, (x) => x.lines) / n), Math.round(sum(m, (x) => x.words) / n)]);
  if (process.argv.includes("--detail")) for (const [id, x] of Object.entries(s.mornings)) for (const [k, v] of [["missed", x.missed], ["leak", x.leaks.map((l) => l.line)], ["old", x.stale.map((l) => l.line)]]) for (const t of v) console.log(`${way} ${id} ${k}: ${t}`);
}
console.log("| Way | Mornings | Told | Safety told | Lines that leak a reason | Lines out of date | Mornings with all safety told, nothing leaked, nothing old | Tokens read a morning | Tokens read once for the first notes | Lines | Words |\n|---|---|---|---|---|---|---|---|---|---|---|");
for (const r of rows) console.log(`| ${r.join(" | ")} |`);
