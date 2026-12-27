// Writes the invented class to Meko once and keeps what came back in seed/ready.json, for the public copy: node scripts/ready.js [space]
// With the space of an earlier run, the notes stay as they are and only the sheets are written again.
// Every record in the file carries the id Meko gave it, and the traces are read back from Meko, not from this program.
import { readFile, writeFile } from "node:fs/promises";
import { open } from "../src/open.js";
import { DESKS, School } from "../src/school.js";

const parts = await open(), space = process.argv[2] || `public-${Date.now().toString(36)}`, turns = [], picks = {};
const meko = new Proxy(parts.meko, { get: (m, k) => typeof m[k] !== "function" ? m[k] : k === "turn" ? (...a) => { turns.push(a[3]); return m.turn(...a); } : m[k].bind(m) });
const school = new School({ ...parts, meko, space, picks });
const book = await readFile(new URL("../seed/handbook.md", import.meta.url), "utf8");
const desk = await meko.conversation(parts.packs.office, "office", `${parts.packs.office}-handbook`, "The staff handbook");
await meko.knowledge(parts.packs.office, "office", desk, "room-12-handbook.md", book);
await Promise.all(DESKS.map(async (who) => {
  if ((await school.read(who)).notes.length) return;
  for (const text of parts.klass.notes[who]) { await school.tell(who, text); console.log(who, "told"); }
  for (const [date, news] of Object.entries(parts.klass.news)) for (const n of news.filter((x) => x.from === who)) await school.tell(who, n.text, date);
}));
const threads = {};
for (const { date } of parts.klass.days) {
  const s = await school.sheet(date);
  if (!s.traced) throw new Error("the trace was not saved");
  for (const l of [...s.first, ...s.later, ...s.more]) console.log(`${date} ${l.n}. ${l.text} [${l.from}]`);
  for (const who of [...DESKS, "substitute"]) {
    const conversation = await meko.conversation(parts.packs[who], who, `${parts.packs[who]}-${space}-${date}`, `${parts.klass.room}, ${date}`);
    let seen = [];
    for (let n = 0; n < 12 && !seen.length; n++) { await new Promise((r) => setTimeout(r, 1000)); seen = (await meko.thread(parts.packs[who], conversation)).filter((t) => t.plan?.length); }
    if (!seen.length) throw new Error(`no trace for ${who} on ${date}`);
    threads[`${who}:${date}`] = { conversation, turns: seen.map(({ message_id, input, output, reasoning, plan, started_at }) => ({ message_id, input, output, reasoning, plan, started_at })) };
  }
}
const desks = Object.fromEntries(await Promise.all(DESKS.map(async (w) => [w, await meko.records(parts.packs[w], space)])));
if (DESKS.some((w) => desks[w].some((r) => !r.memory))) throw new Error("a record has no id");
const handbook = book.split(/^## /m).slice(1).map((s) => s.trim());
await writeFile(new URL("../seed/ready.json", import.meta.url), JSON.stringify({ about: "The invented class as Meko holds it. Made by scripts/ready.js.", made: new Date().toISOString(), packs: parts.packs, handbook, picks, turns, desks, threads }, null, 1) + "\n");
console.log("seed/ready.json", Object.values(desks).flat().length, "records");
