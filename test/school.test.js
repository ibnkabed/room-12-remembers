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
