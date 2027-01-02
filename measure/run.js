// Measures one way on the sixty mornings: node measure/run.js memory|file|news [second|third|third-tuned|fourth|fourth-tuned|fifth|fifth-tuned|tuned|--try]
// third = the thirty written for build 0.6.0; they run without Meko, on the store every visitor of the public site has (store.js).
// fourth = the thirty written after the third set had shown its mistakes, run the same way; third-tuned = the third again on that program.
// fifth = thirty more, written after the fourth had shown its mistakes; fourth-tuned = the fourth again on that program.
// second-tuned = the thirty again after later fixes; second = the thirty mornings written after the first result; tuned = the sixty again, on the program as it became.
// It writes after every note and every morning, so a run that stopped goes on from the same place. --try uses a room that is not in the sixty.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { open } from "../src/open.js";
import { School } from "../src/school.js";
import { DATES, morning } from "./key.js";
import { score } from "./score.js";
import { openShelf } from "./store.js";

const way = process.argv[2], trial = process.argv.includes("--try"), set = ["second-tuned", "second", "third-tuned", "third", "fourth-tuned", "fourth", "fifth-tuned", "fifth", "tuned"].find((s) => process.argv.includes(s));
const { ROOMS } = await import(set?.startsWith("fifth") ? "./rooms5/index.js" : set?.startsWith("fourth") ? "./rooms4/index.js" : set?.startsWith("third") ? "./rooms3/index.js" : set?.startsWith("second") ? "./rooms2/index.js" : "./rooms/index.js");
if (!["memory", "file", "news"].includes(way)) throw new Error("memory, file or news");
const here = new URL("./", import.meta.url), out = new URL(`results/${trial ? "try-" : set ? `${set}-` : ""}${way}.json`, here);
const rooms = trial ? { 0: (await import("./try.js")).default } : ROOMS, dates = trial ? DATES.slice(0, 3) : DATES;
await mkdir(new URL("results/", here), { recursive: true });
const state = await readFile(out, "utf8").then(JSON.parse, () => ({ way, started: new Date().toISOString(), run: Date.now().toString(36), told: {}, first: {}, mornings: {} }));
const save = async () => { await writeFile(new URL(out.href + ".tmp"), JSON.stringify(state, null, 1)); await rename(new URL(out.href + ".tmp"), out); };

// Every call to the model is counted here, outside the program. No quota is not a result: the call waits, and after two hours the run stops.
let used = { calls: 0, read: 0, written: 0 };
const real = globalThis.fetch, rest = (ms) => new Promise((r) => setTimeout(r, ms));
globalThis.fetch = async (url, o) => {
  if (String(url) !== process.env.MODEL_URL) return real(url, o);
  for (const end = Date.now() + 7200000; Date.now() < end; await rest(10000)) {
    const r = await real(url, { ...o, signal: AbortSignal.timeout(120000) }).catch(() => null);
    if (!r || r.status === 429 || r.status >= 500) continue;
    const reply = await r.clone().json().catch(() => ({}));
    if (reply.usage) { used.calls++; used.read += reply.usage.prompt_tokens; used.written += reply.usage.completion_tokens; state.model = reply.model; }
    return r;
  }
  console.log("no quota for two hours, stopped; start it again to go on"); process.exit(3);
};
const add = (a = { calls: 0, read: 0, written: 0 }, b) => ({ calls: a.calls + b.calls, read: a.read + b.read, written: a.written + b.written });
const count = async (work) => { used = { calls: 0, read: 0, written: 0 }; const got = await work(); return [got, used]; };

const shelf = process.env.SHELF_DIR ? await openShelf(process.env.SHELF_DIR) : null, parts = shelf || await open(), prompt = await readFile(new URL("whole-file.txt", here), "utf8");
state.version ??= parts.version;
if (state.version !== parts.version) throw new Error(`started on ${state.version}, this is ${parts.version}`);

for (const [no, room] of Object.entries(rooms)) {
  const klass = { room: room.name, bell: "8:05", children: room.children, activities: room.activities, desks: parts.klass.desks, days: dates.map((date) => ({ date, substitute: "Sub" })) };
  const school = new School({ ...parts, klass, space: `m${no}-${state.run}`, ...(shelf && { meko: await shelf.of(`m${no}-${state.run}`) }) });
  const tell = async (n, bucket, key) => {
    if (state.told[`${no}.${n.id}`]) return;
    const [note, spent] = await count(() => school.tell(n.desk, n.text, n.date && !n.stays ? n.date : ""));
    state.told[`${no}.${n.id}`] = note.cards.map((c) => c.action || `(${c.kind})`);
    bucket[key] = add(bucket[key], spent);
    await save();
  };
  if (way === "memory") for (const n of room.standing) await tell(n, state.first, no);
  for (const date of dates) {
    const id = `${no} ${date}`, m = morning(room, date);
    if (state.mornings[id]?.sheet) continue;
    const spent = (state.spent ??= {});
    let sheet;
    if (way === "memory") {
      for (const n of m.notes.filter((x) => x.date === date)) await tell(n, spent, id);
      const [s, u] = await count(() => school.sheet(date));
      spent[id] = add(spent[id], u);
      sheet = [...s.first, ...s.later, ...s.lessons, ...s.more].map((l) => l.text).concat(s.away.length ? `Away today: ${s.away.join(", ")}` : []);
    } else {
      const notes = way === "file" ? m.notes : m.notes.filter((n) => n.date === date);
      const line = (n) => `${n.desk}${n.date === date ? ", this morning" : ""}${n.date && !n.stays ? " (today)" : ""}: ${n.text}`;
      const [s, u] = await count(async () => notes.length ? parts.ask(prompt, { today: `${m.day}`, timetable_today: m.activities, room: room.name, children: room.children, notes: notes.map(line) }).catch(() => ({ lines: [] })) : { lines: [] });
      spent[id] = u;
      sheet = (s.lines || []).map(String);
    }
    state.mornings[id] = { ...score(m, sheet), tokens: spent[id], sheet };
    await save();
    const r = state.mornings[id];
    console.log(`${way} ${id}: told ${r.told}/${r.due}, safety ${r.safetyTold}/${r.safetyDue}, leaks ${r.leaks.length}, out of date ${r.stale.length}, read ${r.tokens?.read}`);
  }
}
state.finished ??= new Date().toISOString();
await save();
console.log(`${way}: finished`);
