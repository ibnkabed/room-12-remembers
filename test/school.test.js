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
