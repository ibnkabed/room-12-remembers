// Many invented mornings, each a chain of random acts by the desks and the substitute. After every act the report must tell the sheet as it is.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { School } from "../src/school.js";
import { Shelf } from "../src/shelf.js";

const read = async (p) => JSON.parse(await readFile(new URL(p, import.meta.url), "utf8"));
const klass = await read("../seed/class.json"), ready = await read("../seed/ready.json"), DATE = klass.days[0].date;
const random = (n) => () => ((n = Math.imul(n ^ (n >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 2 ** 32;
const store = () => { const m = new Map(); return { get: async (k) => structuredClone(m.get(k)), put: async (k, v) => void m.set(k, structuredClone(v)), all: async (p) => [...m.keys()].filter((k) => k.startsWith(p)).sort().map((k) => structuredClone(m.get(k))) }; };
/** A model that says what the note says. "PRIVATE" stays, "AWAY <child>" and "HERE <child>" speak of a child. */
const ask = async (system, input) => {
  if (!("existing_cards" in input)) return "passages" in input ? { known: false, ask: "office" } : { action: "", changed: [], wrong: [], ids: [], text: "" };
  const t = input.note.replace(/^The substitute asked: .*?Tell the substitute this answer: /, ""), of = klass.children.find((c) => t.includes(c)) || "";
  return { cards: [{ kind: /^PRIVATE/.test(t) ? "private" : /^AWAY/.test(t) ? "absent" : /^HERE/.test(t) ? "back" : /^Never/.test(t) ? "safety" : "useful", child: of, action: /^(PRIVATE|AWAY|HERE)/.test(t) ? "" : t, replaces: [] }] };
};
/** Meko as the public site meets it: it forgets nothing, now and then does not answer, and shows a turn late. seed: the same seed is written once. */
function meko(chance, faults) {
  const convs = new Map(); let n = 0;
  const maybe = () => { if (chance() < faults) throw new Error("429"); };
  return {
    conversation: async (p, a, s) => { maybe(); if (!convs.has(s)) convs.set(s, { id: `conv${++n}`, turns: [] }); return convs.get(s).id; },
    remember: async () => { maybe(); return { results: [{ id: `memory-${++n}` }] }; },
    turn: async (p, a, c, seed, input, output, reasoning, plan) => { maybe(); const t = [...convs.values()].find((x) => x.id === c).turns; if (!t.some((x) => x.seed === seed)) t.push({ seed, input, output, reasoning, plan, message_id: `turn${++n}`, started_at: new Date(++clock).toISOString() }); return {}; },
    thread: async (p, c) => { maybe(); const base = Object.values(ready.threads).find((x) => x.conversation === c); return structuredClone(base ? base.turns : [...convs.values()].find((x) => x.id === c).turns.slice(0, chance() < 0.2 ? -1 : undefined)); },
    tool: async (name) => { maybe(); return { results: name === "context_search" ? { memory: [], knowledge_base: [] } : [{ id: `shared-${++n}` }] }; },
  };
}
let clock = Date.parse("2027-01-11T06:00:00Z");

async function morning(number, faults) {
  const chance = random(number * 7919 + 1), some = (l) => l[Math.floor(chance() * l.length)], log = [];
  const quiet = console.error; console.error = () => {};
  try {
    const far = faults === null ? null : meko(chance, faults), held = store();
    // The site puts a quiet room to sleep and opens it again from what it stored.
    const open = () => new School({ meko: new Shelf({ meko: far, ready, store: held, space: "v1", now: () => ++clock, pause: 3 }), ask, packs: ready.packs, klass, space: "v1", picks: { ...ready.picks }, wait: 0 });
    let school = open();
    const notes = [], counts = [];
    let asked = 0;
    const check = async () => {
      const s = await school.sheet(DATE), a = await school.audit(DATE), all = [...s.first, ...s.later, ...s.lessons, ...s.more], say = `morning ${number}: ${log.join("; ")}`;
      if (counts.at(-1) !== JSON.stringify(all.map((l) => l.text))) counts.push(JSON.stringify(all.map((l) => l.text)));
      assert.ok(a.ready, `not ready, ${say}`);
      assert.deepEqual(a.lines.map((l) => [l.n, l.id, l.from, l.why]), all.map((l) => [l.n, l.id, l.from, l.why]), say);
      assert.deepEqual(a.lines.map((l) => l.text), all.map((l) => l.text.replace(/\s+/g, " ")), say);
      assert.deepEqual(Object.fromEntries(s.kept.map((k) => [k.from, k.count])), a.kept.reduce((o, k) => ({ ...o, [k.from]: (o[k.from] || 0) + 1 }), {}), `kept, ${say}`);
      assert.deepEqual(a.away, s.away, `away, ${say}`);
      assert.equal(a.asked.length, asked, `questions, ${say}`);
      assert.equal(a.versions.at(-1).lines, all.length, `last version, ${say}`);
      assert.ok(a.versions.length >= counts.length, `history ${a.versions.length} of ${counts.length}, ${say}`);
      assert.ok(a.checks[0].ok, say);
      if (all.length) { const l = some(all), w = await school.why(DATE, l.n, `${l.id} | `); assert.deepEqual([w?.from, w?.why], [l.from, l.why], `why, ${say}`); }
    };
    await check();
    for (let n = 0; n < 7; n++) {
      const who = some(["nurse", "teacher", "office"]), child = some(klass.children), act = Math.floor(chance() * 7);
      if (act < 3) {
        const text = some([`The ${some(["red", "tall", "small"])} cupboard number ${n + 20} holds the ${some(["glue", "paint", "chalk"])}.`, `PRIVATE ${child} matter ${n}`, `AWAY ${child}`, `HERE ${child}`, `Never leave window ${n + 20} open.`, `Line one of ${n + 20}.\nLine two of it.`]);
        log.push(`${who} tells "${text}"`); notes.push([who, (await school.tell(who, text, chance() < 0.5 ? DATE : "")).id]);
      } else if (act === 3 && notes.length) { const [w, id] = notes.splice(Math.floor(chance() * notes.length), 1)[0]; log.push(`${w} takes ${id} back`); await school.takeBack(w, id); }
      else if (act === 4) { const q = some([`Where is thing ${n}?`, `Why can't ${child} go?`, "What do I need to know before lunch?"]); log.push(`asks "${q}"`); await school.question(DATE, q); asked++; }
      else if (act === 5) { const q = (await school.asked(DATE)).find((x) => !x.done); if (q) { log.push(`answers "${q.text}"`); await school.answer(q.from, q.id, `It is in drawer ${n + 40}.`, DATE); } }
      else { log.push("learns"); const l = await school.learn(DATE, `Song ${n + 60} calms the room.`); await school.review(l.waiting, l.id, chance() < 0.7); }
      if (chance() < 0.25) { log.push("sleeps"); school = open(); }
      await check();
    }
  } finally { console.error = quiet; }
}
for (const [name, faults] of [["without Meko", null], ["with Meko", 0], ["with a Meko that often does not answer", 0.25]])
  test(`the report tells every morning as it was, ${name}`, async () => {
    const wrong = [];
    for (let n = 1; n <= 60; n++) try { await morning(n, faults); } catch (e) { wrong.push(e.message.slice(0, 700)); }
    assert.equal(wrong.length, 0, `${wrong.length} of 60 mornings\n${process.env.ALL ? wrong.map((w) => w.split("\n")[0].slice(0, 260)).join("\n") : wrong[0]}`);
  });
