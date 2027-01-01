// What the third set of mornings showed, each mistake with its own test.
import test from "node:test";
import assert from "node:assert/strict";
import { broken, counted, decide, writer, invented, noDose, pairOf, saysOf, staysHere, tidy, turned } from "../src/rules.js";
import { School } from "../src/school.js";

const children = ["Freya Lindqvist", "Kofi Mensah", "Poppy Ashdown", "Amara Diallo", "Ibrahim Saleh", "Yara Haddad", "Mei Zhou", "Rosalind Kerr", "Abel Girma", "Oscar Penhale", "Jonah Fell", "Wesley Cho", "Silas Grove"];
const desks = { nurse: { called: "the nurse" }, teacher: { called: "the class teacher" }, office: { called: "the office" } };
const card = (id, from, action, more = {}) => ({ id, note: id, from, kind: "useful", child: "", date: "", days: [], activity: "", action, replaces: [], ...more });
// answers: what the model says to each kind of question
const split = (who, text, date, cards, answers, others = []) => new School({ klass: { children, desks }, meko: {}, packs: {}, ask: async (s, i) => "older_line" in i ? answers.both?.(i) ?? { both: true } : "older_sentences" in i ? answers.still?.(i) ?? { wrong: [] }
  : "older_instructions" in i ? answers.update?.(i) ?? { changed: [] } : "existing_cards" in i ? { cards: answers.cards } : { action: answers.second || "" } }).split(who, "n", text, date, cards, "", others);

test("two children who do not share a table is no secret", () => {
  assert.ok(!staysHere("Freya Lindqvist and Kofi Mensah do not share a table, it ends in tears."));
  for (const t of ["Do not share this with the class.", "Please don't repeat it.", "Her mother told me in confidence."]) assert.ok(staysHere(t), t);
});
test("a note about a table does not make another child lead the line", async () => {
  const old = card("a", "teacher", "Line up at the painted fish. Kofi Mensah leads, Beatrice closes the door.");
  const wrong = { update: () => ({ changed: [{ number: 1, text: "Line up at the painted fish. Freya Lindqvist leads, Beatrice closes the door." }] }) };
  const out = await split("teacher", "Freya Lindqvist and Kofi Mensah do not share a table, it ends in tears.", "", [old], { ...wrong, cards: [{ kind: "useful", child: "", action: "Do not let Freya Lindqvist and Kofi Mensah share a table." }] });
  assert.deepEqual(out.map((c) => [c.action, c.replaces]), [["Do not let Freya Lindqvist and Kofi Mensah share a table.", []]]);
  const day = await split("teacher", "Kofi hurt his ankle. Freya leads the line today.", "2027-02-10", [old], { ...wrong, cards: [{ kind: "today", child: "Freya Lindqvist", action: "Freya leads the line today." }] });
  assert.deepEqual(day.flatMap((c) => c.replaces), ["a"]);
});
test("advice nobody wrote is taken out", async () => {
  const text = "Kofi hurt his ankle. Freya leads the line today.";
  assert.ok(invented("Kofi needs to avoid running and jumping. Keep him seated when possible.", text, children));
  const out = await split("teacher", text, "2027-02-10", [], { cards: [{ kind: "today", child: "Freya Lindqvist", action: "Freya leads the line today." }, { kind: "safety", child: "Kofi Mensah", action: "Kofi needs to avoid running and jumping. Keep him seated when possible." }] });
  assert.deepEqual(out.map((c) => c.action), ["Freya leads the line today."]);
});
test("a child is absent only when the note says so of that child", () => {
  const ill = "The Hendersons are both ill. Today Dana Holt collects Poppy, with the same word.";
  assert.ok(!saysOf("absent", "Poppy Ashdown", ill, children));
  assert.ok(!saysOf("back", "Yara Haddad", "Rosalind Kerr is off today, Mei claps for her.", children));
  for (const t of ["Poppy is at home with a cold.", "Poppy Ashdown is not in today.", "Poppy has a fever. She stays home.", "Poppy won't be in today.", "Poppy is not coming.", "Poppy Ashdown is off today, Mei claps for her."]) assert.ok(saysOf("absent", "Poppy Ashdown", t, children), t);
  assert.ok(saysOf("back", "Poppy Ashdown", "Poppy is here after all.", children));
  const cards = tidy([{ kind: "safety", child: "Poppy Ashdown", action: "Dana Holt collects Poppy today." }, { kind: "absent", child: "Poppy Ashdown" }], { note: "n", from: "office", date: "2027-02-03", text: ill, children, called: "the office" });
  assert.deepEqual(cards.map((c) => c.kind), ["safety"]);
});
test("who claps for whom stays as it was written", () => {
  const text = "Rosalind Kerr is off today, Mei claps for her.";
  assert.equal(turned("Clap for Mei when Rosalind Kerr is absent.", text, children), "Mei claps for Rosalind.");
  assert.equal(turned("Mei claps for Rosalind today.", text, children), "Mei claps for Rosalind today.");
});
test("medicine is given only when the note asks for it", () => {
  const text = "Amara has her medicine at breakfast from now on. She does not come to me any more.";
  assert.equal(noDose("Give Amara her medicine at breakfast. She no longer comes to the nurse for it.", text), "Amara has her medicine at breakfast from now on. She no longer comes to the nurse for it.");
  assert.equal(noDose("Give Amara her inhaler before PE.", "Amara needs two puffs of her inhaler before PE."), "Give Amara her inhaler before PE.");
});
test("a line about 'him' names the child", () => {
  const [c] = tidy([{ kind: "today", child: "", action: "Liya from Room 3 will translate for him this morning." }], { note: "n", from: "office", date: "2027-02-09", text: "Abel's sister Liya comes over from Room 3 this morning to translate for him.", children, called: "the office" });
  assert.match(c.action, /^Abel/);
});
test("small paint cups do not end the watch over glue and crayons", () => {
  const old = card("a", "teacher", "Watch Oscar during art to ensure he doesn't put glue or crayons in his mouth.", { kind: "safety", child: "Oscar Penhale", activity: "art" });
  const [c] = tidy([{ kind: "today", child: "Oscar Penhale", action: "Oscar gets paint from the small cups, not the big tubs during art on Friday.", replaces: ["c1"] }], { note: "n", from: "teacher", date: "2027-02-05", text: "The big paint tubs are not for Oscar. He gets the small cups I filled.", children, existing: { c1: old }, called: "the class teacher" });
  assert.deepEqual(c.replaces, []);
});
test("news from one desk ends the line of another that cannot be true beside it", async () => {
  const quill = card("q", "teacher", "Mrs. Quill collects Ibrahim at 9:20 on Tuesdays and Thursdays for half an hour.", { child: "Ibrahim Saleh" }), lunch = card("l", "office", "Ibrahim's lunch has a blue sticker.", { child: "Ibrahim Saleh" });
  const both = (i) => ({ both: !/9:20/.test(i.older_line) });
  const out = await split("office", "Mrs. Quill is ill. Ibrahim stays with you all morning.", "2027-02-04", [lunch], { both, cards: [{ kind: "today", child: "Ibrahim Saleh", action: "Ibrahim stays with you all morning." }] }, [quill]);
  assert.deepEqual(out.map((c) => [c.from, c.replaces]), [["office", ["q"]]]);
  const day = decide([quill, lunch, ...out], "2027-02-04", []);
  assert.deepEqual(day.said.map((c) => c.id).sort(), ["l", "n.0"]);
  assert.equal(decide([quill, lunch, ...out], "2027-02-09", []).said.length, 2); // today's news ends with the day
});
test("plain water until the new soap comes ends when it comes", async () => {
  const old = [card("a", "nurse", "Yara rinses with plain water only until new soap arrives.", { child: "Yara Haddad" }), card("b", "nurse", "Yara must rinse with plain water only. Never use the pink one.", { child: "Yara Haddad" })];
  const out = await split("nurse", "Yara's new soap is here. It is the green bottle by the tap, from today on.", "", old, { both: () => ({ both: false }), still: () => ({ wrong: [1] }), cards: [{ kind: "useful", child: "Yara Haddad", action: "Yara uses the green bottle by the tap." }] });
  assert.deepEqual(out.flatMap((c) => c.replaces).sort(), ["a", "b"]);
  assert.ok(!/water/.test(out.map((c) => c.action).join(" ")));
  assert.match(out.map((c) => c.action).join(" "), /Never use the pink one/);
});
test("a safety line is never ended by news about somebody else, or when the two answers disagree", async () => {
  const old = [card("a", "nurse", "If anyone bleeds, send Mei Zhou to fetch the nurse.", { kind: "safety", child: "Mei Zhou" }), card("b", "nurse", "In the garden the orange case goes with you, and Jonah keeps his shoes on.", { kind: "safety", child: "Jonah Fell" })];
  const out = await split("nurse", "Jonah does not go into the garden today.", "2027-02-05", old, { both: () => ({ both: false }), cards: [{ kind: "today", child: "Jonah Fell", action: "Jonah does not go into the garden today." }] });
  assert.deepEqual(out.flatMap((c) => c.replaces), []);
});
test("who is away changes no instruction", async () => {
  const out = await split("office", "Poppy Ashdown is absent today.", "2027-02-05", [card("a", "office", "Poppy takes the bus.", { child: "Poppy Ashdown" })], { update: () => { throw new Error("asked"); }, cards: [{ kind: "absent", child: "Poppy Ashdown" }] });
  assert.deepEqual(out.map((c) => c.kind), ["absent"]);
});
test("two children who may sit together are not ordered to", async () => {
  assert.ok(pairOf("Keep Wesley Cho and Silas Grove apart.", children));
  const old = card("a", "teacher", "Keep Wesley Cho and Silas Grove apart.", { kind: "safety" });
  const out = await split("teacher", "Wesley and Silas have earned it: from now on they may sit together.", "", [old], { update: () => ({ changed: [{ number: 1, text: "Keep Wesley Cho and Silas Grove together." }] }), cards: [{ kind: "useful", child: "", action: "Wesley Cho may sit next to Silas Grove from now on." }] });
  assert.deepEqual(out.map((c) => [c.action, c.replaces]), [["Wesley Cho may sit next to Silas Grove from now on.", ["a"]]]);
});
test("two cards of one note that say the same are one line, and no number is lost", () => {
  const of = (id, action) => card(id, "nurse", action, { note: "n", kind: "safety", child: "Jonah Fell" });
  const said = (...a) => decide(a.map((x, i) => of(`n.${i}`, x)), "2027-02-05", []).said.length;
  assert.equal(said("In the garden, carry the orange case and ensure Jonah keeps his shoes on.", "In the garden the orange case goes with you, and Jonah Fell keeps his shoes on."), 1);
  assert.equal(said("Jonah carries the orange case at 10:15.", "Jonah carries the orange case to the garden and keeps his shoes on."), 2);
});
test("a child in both lines is not enough to end a line about the whole class", async () => {
  const old = card("a", "teacher", "We line up at the painted fish. Kofi Mensah leads, Amara closes the door.");
  const out = await split("teacher", "We bake rolls. Amara shapes the dough and stays away from the oven.", "2027-02-04", [old], { both: () => ({ both: false }), still: () => ({ wrong: [1, 2] }), cards: [{ kind: "today", child: "Amara Diallo", action: "Amara shapes the dough and stays away from the oven." }] });
  assert.deepEqual(out.flatMap((c) => c.replaces), []);
});
test("two children may sit together, and the older line ends even with a second sentence and a model that says nothing", async () => {
  const old = card("a", "teacher", "Keep Wesley Cho and Silas Grove apart. They talk all day when sitting side by side.");
  const other = card("b", "teacher", "Keep Wesley Cho and Jonah Fell apart.");
  const out = await split("teacher", "Wesley and Silas have earned it: from now on they may sit together.", "", [old, other], { cards: [{ kind: "useful", child: "", action: "Let Wesley Cho and Silas Grove sit together. They have earned this." }] });
  assert.deepEqual(out.map((c) => c.replaces), [["a"]]);
  const because = card("a", "teacher", "Keep Wesley Cho and Silas Grove apart as they talk all day when sitting side by side.");
  const again = await split("teacher", "From now on Wesley and Silas may sit together.", "", [because], { cards: [{ kind: "useful", child: "", action: "Wesley Cho and Silas Grove may sit together." }] });
  assert.deepEqual(again.map((c) => c.replaces), [["a"]]);
  const allow = await split("teacher", "From now on Wesley and Silas may sit together.", "", [because], { cards: [{ kind: "useful", child: "", action: "Allow Wesley Cho and Silas Grove to sit together as they have earned this privilege." }] });
  assert.deepEqual(allow.map((c) => c.replaces), [["a"]]);
  const same = await split("teacher", "Keep Wesley and Silas apart.", "", [old], { cards: [{ kind: "useful", child: "", action: "Keep Wesley Cho and Silas Grove apart." }] });
  assert.deepEqual(same.flatMap((c) => c.replaces), []);
});
test("a word the news does not change is not swapped: the glue stays glue", async () => {
  const old = card("a", "teacher", "Watch Oscar Penhale during art, he puts glue and crayons in his mouth.", { child: "Oscar Penhale" });
  const swap = { update: () => ({ changed: [{ number: 1, text: "Watch Oscar Penhale during art, he puts paint and crayons in his mouth." }] }), cards: [{ kind: "today", child: "Oscar Penhale", action: "Oscar Penhale gets the small paint cups, not the big paint tubs." }] };
  const text = "The big paint tubs are not for Oscar. He gets the small cups I filled.";
  assert.deepEqual((await split("teacher", text, "2027-02-05", [old], swap)).flatMap((c) => c.replaces), []);
  const ends = await split("teacher", text, "2027-02-05", [old], { ...swap, both: () => ({ both: false }) });
  assert.deepEqual(ends.flatMap((c) => c.replaces), ["a"]);
});
test("a sentence that leans on one that is gone goes with it, and safety never does", async () => {
  const books = (kind) => card("a", "teacher", "Library books must be returned on Wednesdays. Place them in the red crate.", { kind, child: kind === "safety" ? "Yara Haddad" : "" });
  const news = { both: () => ({ both: false }), still: () => ({ wrong: [1] }) }, text = "The library is closed today. Yara's library books stay here until next week.";
  const cards = [{ kind: "today", child: "Yara Haddad", action: "The library is closed today. Yara's library books stay here until next week." }];
  const gone = await split("teacher", text, "2027-02-03", [books("useful")], { ...news, cards });
  assert.ok(!gone.some((c) => /red crate/.test(c.action)));
  assert.ok((await split("teacher", text, "2027-02-03", [books("safety")], { ...news, cards })).some((c) => /red crate/.test(c.action)));
});
test("what is still true comes after the sentence that says who it is about", async () => {
  const old = card("a", "nurse", "Yara Haddad washes her hands with the soap in the white bottle. Never let her use the pink one.", { kind: "safety", child: "Yara Haddad" });
  const [c] = await split("nurse", "Yara's soap is used up. Until I bring a new one she rinses with plain water only.", "", [old], { still: (i) => ({ wrong: i.older_sentences.filter((x) => /white bottle/.test(x.text)).map((x) => x.number) }), cards: [{ kind: "safety", child: "Yara Haddad", action: "Yara rinses her hands with plain water only until new soap arrives.", replaces: ["c1"] }] });
  assert.match(c.action, /^Yara rinses .*pink one\.$/);
});
test("each number stays with the thing its own sentence counts", () => {
  const text = "Two laptops are at the repair shop. 12 out, 12 back today.";
  assert.equal(counted("12 laptops are at the repair shop. Only 12 laptops are available today.", text, children), "Two laptops are at the repair shop. Only 12 laptops are available today.");
  for (const ok of ["Two laptops are at the repair shop.", "Collect 14 laptops from Room 9 at 9:20."]) assert.equal(counted(ok, text, children), ok);
});
test("a line that counts the same things is asked about alone when it was passed over", async () => {
  const old = card("a", "teacher", "On Wednesdays collect 14 laptops from Room 9 and return them at the end of the day.", { days: ["Wednesday"] });
  let asked = 0;
  const out = await split("teacher", "Two laptops are at the repair shop. 12 out, 12 back today.", "2027-02-03", [old], { update: () => asked++ ? { changed: [{ number: 1, text: "On Wednesdays collect 12 laptops from Room 9 and return them at the end of the day." }] } : { changed: [] }, cards: [{ kind: "today", child: "", action: "Only 12 laptops are available for use today." }] });
  assert.equal(asked, 2);
  assert.ok(out.some((c) => c.replaces.includes("a") && /12 laptops from Room 9/.test(c.action)));
});
test("nobody is sent to a door that is broken, and a line about safety stays", async () => {
  assert.deepEqual(broken("The main door is broken. Everybody uses the side entrance."), ["main door"]);
  const line = (kind) => card("a", "office", "The side entrance is locked at 8:20. Latecomers must ring at the main door.", { kind });
  const cards = [{ kind: "today", child: "", action: "Everybody uses the side entrance today, it stays open." }], text = "The main door is broken. Everybody uses the side entrance today, it stays open.";
  const out = await split("office", text, "2027-02-11", [line("useful")], { cards });
  assert.ok(out.some((c) => c.replaces.includes("a")) && !out.some((c) => /ring at the main door/.test(c.action)));
  assert.deepEqual((await split("office", text, "2027-02-11", [line("safety")], { cards })).flatMap((c) => c.replaces), []);
});
test("the never at the end of a sentence is not lost with it", async () => {
  const old = card("a", "nurse", "Yara Haddad must use the soap in the white bottle, never the pink one.", { child: "Yara Haddad" });
  const [c] = await split("nurse", "Yara's soap is used up. Until I bring a new one she rinses her hands with plain water only.", "", [old], { still: (i) => ({ wrong: i.older_sentences.filter((x) => /white/.test(x.text)).map((x) => x.number) }), cards: [{ kind: "useful", child: "Yara Haddad", action: "Yara must not use the soap, she rinses with plain water only until new soap arrives.", replaces: ["c1"] }] });
  assert.match(c.action, /Never the pink one\.$/);
});
test("soap that is used up is not asked for, her never stays, and another child's soap is not hers", async () => {
  const line = (child, kind) => card("a", "nurse", `${child.split(" ")[0]} must use the soap in the white bottle, never the pink one.`, { child, kind });
  const cards = [{ kind: "useful", child: "Yara Haddad", action: "Yara rinses with plain water only until more arrives." }], text = "Yara's soap is used up. Until I bring a new one she rinses with plain water only.";
  for (const kind of ["useful", "safety"]) {
    const out = await split("nurse", text, "", [line("Yara Haddad", kind)], { cards });
    assert.ok(out.some((c) => c.replaces.includes("a")) && !out.some((c) => /white bottle/.test(c.action)) && out.some((c) => /pink one/.test(c.action)), kind);
  }
  assert.deepEqual((await split("nurse", text, "", [line("Mei Zhou", "useful")], { cards })).flatMap((c) => c.replaces), []);
});
test("the reader is told who I is", () => {
  assert.equal(writer("He gets the small cups I filled.", "the class teacher"), "He gets the small cups the class teacher filled.");
  assert.equal(writer("I will be in Room 6.", "the nurse"), "The nurse will be in Room 6.");
});
