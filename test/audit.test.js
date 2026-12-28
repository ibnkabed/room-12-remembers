import test from "node:test";
import assert from "node:assert/strict";
import { audit } from "../src/audit.js";

const DESKS = ["nurse", "teacher", "office"], at = (m) => `2027-01-11T07:${m}:00Z`;
const line = (n, id, from, text, why = "helps today") => ({ n, id, from, text, why });
const sheet = (rows, m, message_id) => ({ message_id, started_at: at(m), input: "What do I need to know before the first bell? Monday, Room 12", output: rows.map((l) => `${l.n}. ${l.text}`).join("\n"), plan: [...rows.map((l) => `line ${l.n} | ${l.id} | ${l.from} | ${l.why} | mem-${l.id}-1234`), "end"] });
const desk = (rows, m) => ({ message_id: "d", started_at: at(m), plan: [...rows, "end"] });
const leo = line(1, "N1", "nurse", "No nuts on Leo's table.", "safety is always said"), maths = line(2, "T1", "teacher", "Maths books are in the blue crate.");
const threads = () => ({ nurse: [desk(["N1 | safety is always said", "N2 | private: nothing to do in class"], "10")], teacher: [desk(["T1 | helps today"], "10")], office: [desk([], "10")], substitute: [sheet([leo, maths], "10", "s2")] });

test("the report counts what was told and kept, and never says what was kept", () => {
  const a = audit(threads(), [leo, maths], DESKS);
  assert.deepEqual([a.ready, a.decisions, a.lines.map((l) => l.text), a.kept], [true, 3, [leo.text, maths.text], [{ from: "nurse", id: "N2", why: "private: nothing to do in class" }]]);
  assert.ok(a.checks.every((c) => c.ok));
});
test("a line that left the sheet was not kept from anybody", () => {
  const t = threads(); t.teacher = [desk(["T1 | helps today", "T2 | helps today"], "10")];
  assert.deepEqual(audit(t, [leo, maths], DESKS).kept.map((k) => k.id), ["N2"]);
});
test("a line its desk never traced, or traced by another rule, is found", () => {
  const t = threads(); t.teacher = [desk(["T1 | safety is always said"], "10")];
  const a = audit(t, [leo, maths], DESKS);
  assert.deepEqual([a.checks[0].n, a.checks[0].total, a.checks[0].ok, a.ready], [1, 2, false, false]);
});
test("a reason that reached the sheet fails its check", () => {
  const bad = { ...leo, text: "Leo has an allergy." }, t = threads(); t.substitute = [sheet([bad, maths], "10", "s")];
  assert.deepEqual(audit(t, [bad, maths], DESKS).checks[1].n, 1);
});
test("the newest sheet is told whatever order the traces come in, and how it changed", () => {
  const t = threads(); t.substitute = [sheet([leo, maths], "20", "new"), sheet([leo], "10", "old"), { started_at: at("15"), input: "Where is the hall pass?", output: "Nobody has told me.", reasoning: "The answer is unknown.", plan: ["end"], message_id: "q" }];
  const a = audit(t, [leo, maths], DESKS);
  assert.deepEqual([a.turns[0].message, a.versions.map((v) => [v.message, v.more, v.less]), a.asked.map((q) => q.kind)], ["new", [["old", 1, 0], ["new", 1, 0]], ["unknown"]]);
});
test("a trace Meko does not show yet is not called ready", () => {
  assert.equal(audit(threads(), [leo], DESKS).ready, false);
  assert.equal(audit({}, [leo], DESKS).ready, false);
});
test("a question Meko does not show yet is waited for", () => {
  const t = threads(); assert.equal(audit(t, [leo, maths], DESKS, "", "question t1").ready, false);
  t.substitute.push({ started_at: at("15"), input: "Where is the hall pass?", reasoning: "The answer is unknown.", plan: ["question t1", "end"] });
  assert.equal(audit(t, [leo, maths], DESKS, "", "question t1").ready, true);
});
