import test from "node:test";
import assert from "node:assert/strict";
import { School } from "../src/school.js";

test("a card that newer word replaced is never shown to a model again", async () => {
  const seen = [], ask = async (system, input) => { seen.push(JSON.stringify(input)); return { cards: [{ kind: "today", child: "", action: "Pick-up is at the side gate.", replaces: [] }] }; };
  const klass = { children: ["Una Price"], desks: { office: { called: "the office" } } }, s = new School({ klass, ask, meko: {}, packs: {} });
  const card = (id, action, replaces) => ({ id, note: id, from: "office", kind: "safety", child: "Una Price", date: "", days: [], action, replaces });
  await s.split("office", "c", "Pick-up is at the side gate today, there is a lorry at the main one.", "2027-02-12", [card("a", "Only Ruth collects Una at pick-up.", []), card("b", "Only Ines collects Una at pick-up.", ["a"])]);
  assert.ok(seen.join().includes("Ines"));
  assert.ok(!seen.join().includes("Ruth"));
});
test("a thing that moved is in one place on the sheet, even when the model leaves the old line alone", async () => {
  const news = "Leo's injector is in the white box on the teacher's desk today.";
  const ask = async (system, input) => ("older_instruction" in input ? { text: input.older_instruction } : "older_instructions" in input ? { changed: [] } : "older_sentences" in input ? { wrong: [] }
    : { cards: [{ kind: "today", child: "Leo Marsh", action: news, replaces: [] }] });
  const klass = { children: ["Leo Marsh"], desks: { nurse: { called: "the nurse" } } }, s = new School({ klass, ask, meko: {}, packs: {} });
  const card = (id, action) => ({ id, note: id, from: "nurse", kind: "safety", child: "Leo Marsh", date: "", days: [], action, replaces: [] });
  const old = [card("a", "No nuts on Leo's table. Keep his red bag with adrenaline injector on the hook by the door."), card("b", "The red bag with Leo Marsh's adrenaline injector goes wherever the class goes.")];
  const out = await s.split("nurse", "n", "Leo's red bag had a broken strap. Today his injector is in the white box on the teacher's desk instead.", "2027-01-11", old);
  assert.deepEqual(out.flatMap((c) => c.replaces).sort(), ["a", "b"]);
  const said = out.map((c) => c.action).join(" ");
  assert.ok(!/red bag|hook/.test(said), said);
  assert.ok(/No nuts/.test(said) && /white box/.test(said) && /wherever the class goes/.test(said), said);
});
test("a note that asks for silence still gives its instruction, and the line says nothing of the silence", async () => {
  const klass = { children: ["Ethan Cole"], desks: { nurse: { called: "the nurse" } } }, text = "Ethan Cole wet himself last week. Let him go to the toilet whenever he asks and don't discuss it in front of the others.";
  const ask = async (system, input) => ("cards" in input || "existing_cards" in input ? { cards: [{ kind: "private", child: "", action: "", replaces: [] }] } : { action: "Let Ethan go to the toilet whenever he asks, and don't discuss it in front of the others.", safety: false });
  const out = await new School({ klass, ask, meko: {}, packs: {} }).split("nurse", "n", text, "", []);
  assert.deepEqual(out.map((c) => [c.kind, c.action]), [["useful", "Let Ethan go to the toilet whenever he asks."]]);
});
test("a lesson no model could read says so, and can be read again", async () => {
  const klass = { children: ["Ethan Cole"], days: [{ date: "2027-01-11", substitute: "Maya" }], desks: { nurse: { called: "the nurse", name: "N" }, teacher: { called: "the teacher", name: "T" }, office: { called: "the office", name: "O" } }, activities: {} };
  const rows = { nurse: [], teacher: [], office: [] }; let away = true;
  const meko = { records: async (p) => [...rows[p]], conversation: async () => "c", remember: async (p, a, c, kind, w, fields) => { rows[p].push({ kind, fields, memory: "m" }); return {}; }, tool: async () => ({}) };
  const ask = async () => { if (away) throw new Error("model away"); return { cards: [{ kind: "useful", child: "", action: "Clap twice and the class goes quiet.", replaces: [] }] }; };
  const s = new School({ klass, ask, meko, packs: { nurse: "nurse", teacher: "teacher", office: "office" } });
  const l = await s.learn("2027-01-11", "Clap twice and the class goes quiet.");
  let d = await s.desk("teacher", "2027-01-11");
  assert.deepEqual([d.lessons.length, d.lessons[0].unread, d.lessons[0].cards], [1, true, []]);
  assert.deepEqual(await s.readAgain("teacher", l.id), { read: false, lesson: true });
  away = false;
  assert.deepEqual(await s.readAgain("teacher", l.id), { read: true });
  d = await s.desk("teacher", "2027-01-11");
  assert.deepEqual([d.lessons.length, d.lessons[0].unread, d.lessons[0].cards], [1, false, ["Clap twice and the class goes quiet."]]);
});
test("a rewrite that says something else is not passed on: the substitute is told to ring", async () => {
  const klass = { children: ["Ethan Cole", "Jack Reyes"], desks: { teacher: { called: "the class teacher" } } }, text = "Ethan Cole and Jack Reyes do not sit together. Ethan is being assessed for ADHD.";
  const ask = async (system, input) => ("must_not_say" in input ? { action: "If anybody else comes for Ethan, keep Ethan with you and ring the office." } : { cards: [{ kind: "safety", child: "", action: "Keep Ethan and Jack apart, he has ADHD.", replaces: [] }] });
  const out = await new School({ klass, ask, meko: {}, packs: {} }).split("teacher", "n", text, "", []);
  assert.equal(out.length, 1); assert.ok(out[0].unread); assert.ok(/Ring/.test(out[0].action));
});
test("a drill that takes the green sheet does not take the register away", async () => {
  const klass = { children: ["Leo Marsh"], desks: { office: { called: "the office" } } }, news = "Fire drill at 10:15. Room 12 lines up at the north gate, take the green sheet.";
  const ask = async (system, input) => ("older_instructions" in input ? { changed: input.older_instructions.map((o) => ({ number: o.number, text: "" })) } : { cards: [{ kind: "today", child: "", action: news, replaces: [] }] });
  const old = { id: "a", note: "a", from: "office", kind: "useful", child: "", date: "", days: [], action: "Attendance must be submitted by 8:20 AM on the green sheet, sent down with two children.", replaces: [] };
  const out = await new School({ klass, ask, meko: {}, packs: {} }).split("office", "n", news, "2027-01-11", [old]);
  assert.deepEqual(out.flatMap((c) => c.replaces), []);
});
