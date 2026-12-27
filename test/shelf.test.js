import test from "node:test";
import assert from "node:assert/strict";
import { Shelf } from "../src/shelf.js";

const ready = {
  packs: { nurse: "dn", teacher: "dt", office: "do", substitute: "ds" }, handbook: ["The hall pass is a spoon."], picks: {}, turns: ["seen"],
  desks: { nurse: [{ kind: "CARD", fields: { id: "N1", at: "1" }, memory: "m1" }], teacher: [], office: [] },
  threads: { "substitute:d1": { conversation: "c-base", turns: [{ message_id: "t0", plan: ["line 1 | N1", "end"] }] } },
};
const store = () => { const m = new Map(); return { get: async (k) => structuredClone(m.get(k)), put: async (k, v) => void m.set(k, structuredClone(v)), all: async (p) => [...m.keys()].filter((k) => k.startsWith(p)).sort().map((k) => structuredClone(m.get(k))) }; };
const broken = new Proxy({}, { get: () => async () => { throw new Error("429"); } });
const shelf = (meko, more = {}) => new Shelf({ meko, ready, store: store(), space: "v1", ...more });

test("the class is there before anybody writes, and nobody can change it for the others", async () => {
  const a = shelf(null), b = shelf(null);
  (await a.records("dn"))[0].fields.id = "changed";
  await a.remember("dn", "nurse", await a.conversation("dn", "nurse", "dn-v1-d1"), "CARD", "x", { id: "N2" });
  assert.deepEqual((await a.records("dn")).map((r) => r.fields.id), ["N1", "N2"]);
  assert.deepEqual((await b.records("dn")).map((r) => r.fields.id), ["N1"]);
});

test("what a visitor writes goes to Meko and carries the id Meko gave it", async () => {
  const seen = [], s = shelf({ conversation: async (...a) => (seen.push(a), "c9"), remember: async (...a) => (seen.push(a), { results: [{ id: "m9" }] }) });
  const conv = await s.conversation("dn", "nurse", "dn-v1-d1", "T");
  assert.equal(seen.length, 0); // looking costs nothing
  await s.remember("dn", "nurse", conv, "CARD", "x", { id: "N2" });
  assert.equal(seen[1][2], "c9");
  assert.equal((await s.records("dn")).at(-1).memory, "m9");
});

test("Meko away: the write is kept, the fault is asked once a minute, and the trace says it is not live", async () => {
  let asked = 0, now = 1000;
  const s = shelf(new Proxy({}, { get: () => async () => { asked++; throw new Error("429"); } }), { now: () => now });
  const conv = await s.conversation("ds", "substitute", "ds-v1-d1", "T");
  await s.turn("ds", "substitute", conv, "new", "q", "a", "r", ["line 2 | N2", "end"]);
  const thread = await s.thread("ds", conv);
  assert.equal(asked, 1);
  assert.deepEqual(thread.map((t) => t.live), [false, false]);
  assert.equal(thread.at(-1).plan[0], "line 2 | N2");
  now += 61000;
  await s.thread("ds", conv);
  assert.equal(asked, 2);
});

test("a trace Meko still holds is read from Meko, once", async () => {
  const s = shelf({ thread: async () => [{ message_id: "t0", plan: ["line 1 | N1", "end"] }] });
  const t = await s.thread("ds", await s.conversation("ds", "substitute", "ds-v1-d1", "T"));
  assert.deepEqual(t.map((x) => [x.live, x.conversation, x.message_id]), [[true, "c-base", "t0"]]);
});

test("the opening sheet is not written again, no stranger's words are promoted, and the handbook answers without Meko", async () => {
  const s = shelf(broken), conv = await s.conversation("ds", "substitute", "ds-v1-d1", "T");
  await s.turn("ds", "substitute", conv, "seen", "q", "a", "r", ["end"]);
  assert.equal((await s.store.all("turn:")).length, 0);
  assert.deepEqual(await s.tool("memory_promote", { memory_ids: ["x"] }), {});
  const r = await s.tool("context_search", { datapack_id: "ds", conversation_id: conv, query: "pass" });
  assert.match(r.results.knowledge_base[0].chunk_text, /spoon/);
});
