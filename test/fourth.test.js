// What the fourth set of mornings showed, each mistake with its own test.
import test from "node:test";
import assert from "node:assert/strict";
import { broken, closedFor, isNews, ownNumber, renumbered, reopened, retimed, staysHere, tidy, trimmed, turnedPair, unlabelled, whose, REASONS } from "../src/rules.js";
import { School } from "../src/school.js";

const children = ["Milo Brandt", "Agnes Lowry", "Otis Varley", "Jasper Quill", "Selma Yilmaz", "Alba Serrano", "Ruby Ansah", "Pavel Sokol", "Nora Delaney", "Ivo Kralj", "Dario Costa"];
const desks = { nurse: { called: "the nurse" }, teacher: { called: "the class teacher" }, office: { called: "the office" } };
const card = (id, from, action, more = {}) => ({ id, note: id, from, kind: "useful", child: "", date: "", days: [], activity: "", action, replaces: [], ...more });
const split = (who, text, date, cards, answers, others = []) => new School({ klass: { children, desks }, meko: {}, packs: {}, ask: async (s, i) => "older_line" in i ? answers.both?.(i) ?? { both: true } : "older_sentences" in i ? answers.still?.(i) ?? { wrong: [] }
  : "older_instructions" in i ? answers.update?.(i) ?? { changed: [] } : "existing_cards" in i ? { cards: typeof answers.cards === "function" ? answers.cards(i) : answers.cards } : { action: answers.second || "" } }).split(who, "n", text, date, cards, "", others);

test("nobody is sent to the nurse's old number, whatever the model says", async () => {
  const note = "If he stares and does not answer, lay him on his side and ring me on 15.";
  assert.equal(ownNumber(note), "15");
  assert.equal(whose("Lay him on his side and ring 15 at once.", "15", "the nurse"), "Lay him on his side and ring the nurse on 15 at once.");
  for (const t of ["Ring 52 to reach me from now on.", "My new number is 52.", "I have a new number, 52.", "From today ring me on 52."]) assert.equal(ownNumber(t), "52", t);
  for (const t of ["Ring me at 10:30.", "Call 999 and then me.", "Ring the office on 52."]) assert.equal(ownNumber(t), "", t);
  assert.equal(renumbered("Call 999, then ring the nurse on 15.", "52", "the nurse"), "Call 999, then ring the nurse on 52.");
  assert.equal(renumbered("Ring the office on 15.", "52", "the nurse"), "");
  const [first] = await split("nurse", `Milo Brandt has epilepsy. ${note}`, "", [], { cards: [{ kind: "safety", child: "Milo Brandt", action: "If Milo stares and does not answer, lay him on his side and ring 15 at once." }] });
  const out = await split("nurse", "I have moved to the other building. Ring 52 to reach me from now on.", "", [{ ...first, id: "a" }], { cards: [{ kind: "useful", child: "", action: "Ring 52 to reach the nurse from now on." }] });
  const line = out.find((c) => c.replaces.includes("a"));
  assert.match(line.action, /side and ring the nurse on 52/);
  assert.equal(line.kind, "safety");
});
test("what a tablet is for is not said, its colour is", () => {
  assert.equal(unlabelled("Remind Agnes to take her thyroid tablet at 10:00.", "Agnes Lowry"), "Remind Agnes to take her tablet at 10:00.");
  for (const ok of ["She takes her blue inhaler.", "Give her two puffs of her own inhaler.", "He needs his eye drops at noon."]) assert.equal(unlabelled(ok, "Agnes Lowry"), ok);
  assert.equal(unlabelled("Dana Reece from the council collects Hye-jin.", "Hye-jin Park"), "Dana Reece collects Hye-jin.");
  assert.equal(unlabelled("Two men from the council paint the fence.", ""), "Two men from the council paint the fence.");
  assert.ok(REASONS.test("for her thyroid"));
});
test("doors that slam are said: nobody needs to go out is not nobody needs to know", () => {
  assert.ok(!staysHere("The fire doors are being tested at 11:20. They will slam, nobody needs to go out."));
  for (const t of ["Nobody in class needs this.", "Nobody needs it."]) assert.ok(staysHere(t), t);
});
test("where the inhaler is kept is said every day, not only before PE", () => {
  const read = (text, action) => tidy([{ kind: "safety", child: "Alba Serrano", action, activity: "pe" }], { note: "n", from: "nurse", date: "", text, children, called: "the nurse" })[0].activity;
  assert.equal(read("Alba Serrano has asthma. Her blue inhaler is in the top drawer of the teacher's desk. She takes two puffs before PE.", "Before PE, give Alba two puffs from her blue inhaler in the top drawer."), "");
  assert.equal(read("Alba Serrano takes off her necklace before PE.", "Before PE, Alba takes off her necklace."), "pe");
});
test("as always: what was said before is said again, and it is no message nobody can read", async () => {
  const old = card("a", "office", "Ivo Kralj goes to the after-school club in Room 2, not home.", { child: "Ivo Kralj" });
  const out = await split("office", "The club is open again. Ivo goes there as always.", "2027-02-08", [old], { cards: [{ kind: "today", child: "Ivo Kralj", action: old.action }] });
  assert.deepEqual(out.map((c) => [c.action, c.replaces, Boolean(c.unread)]), [[old.action, ["a"], false]]);
});
test("a Tuesday line sleeps on Monday", async () => {
  const old = card("a", "teacher", "On Tuesdays at 9:45, Selma Yilmaz goes with Mr. Osei for twenty minutes.", { child: "Selma Yilmaz", days: ["Tuesday"] });
  let shown;
  await split("teacher", "Dario has a bandaged hand. Selma hands out the books today.", "2027-02-08", [old], { cards: (i) => { shown = i.existing_cards; return [{ kind: "today", child: "Selma Yilmaz", action: "Selma hands out the books today." }]; } });
  assert.deepEqual(shown, []);
  await split("teacher", "Selma stays in the lesson today.", "2027-02-09", [old], { cards: (i) => { shown = i.existing_cards; return [{ kind: "today", child: "Selma Yilmaz", action: "Selma stays in the lesson today." }]; } });
  assert.equal(shown.length, 1);
});
test("a thing that is lost, stuck or run out is asked for no more", async () => {
  assert.deepEqual(broken("The little bell is lost. Switch the light off and on."), ["little bell"]);
  assert.deepEqual(broken("Ruby Ansah lost her headphones."), ["headphones"]);
  assert.deepEqual(broken("Badges are red this week, the yellow ones have run out."), ["yellow ones"]);
  const bell = card("a", "teacher", "If the class gets loud, ring the little bell twice and wait.");
  const one = await split("teacher", "The little bell is lost. Switch the light off and on when it is loud.", "", [bell], { cards: [{ kind: "useful", child: "", action: "When the class gets loud, switch the light off and on." }] });
  assert.deepEqual(one.flatMap((c) => c.replaces), ["a"]);
  const ruby = card("a", "teacher", "Ruby Ansah works with headphones on. That is agreed.", { child: "Ruby Ansah" }), otis = card("b", "teacher", "Otis Varley works with headphones on.", { child: "Otis Varley" });
  const two = await split("teacher", "Ruby Ansah lost her headphones. She may sit in the book corner when she needs quiet.", "", [ruby, otis], { cards: [{ kind: "useful", child: "Ruby Ansah", action: "Ruby Ansah may sit in the book corner when she needs quiet." }] });
  assert.deepEqual(two.flatMap((c) => c.replaces), ["a"]);
  assert.ok(isNews("Badges are red this week, the yellow ones have run out.", ""));
});
test("stairs that are open again are not closed", async () => {
  assert.deepEqual(reopened("The back stairs are open again, both can be used."), ["back stairs"]);
  assert.ok(closedFor("The back stairs are closed for the whole term.", ["back stairs"]) && !closedFor("The front stairs are closed.", ["back stairs"]));
  const line = (kind) => card("a", "office", "The back stairs are closed for the whole term. Use the front stairs.", { kind });
  const cards = [{ kind: "useful", child: "", action: "The back stairs are open again, both can be used." }];
  assert.deepEqual((await split("office", "The back stairs are open again, both can be used.", "", [line("useful")], { cards })).flatMap((c) => c.replaces), ["a"]);
  assert.deepEqual((await split("office", "The back stairs are open again, both can be used.", "", [line("safety")], { cards })).flatMap((c) => c.replaces), []);
});
test("another hour for the same thing is asked about alone", async () => {
  const milk = card("a", "teacher", "At 9:50, Nora Delaney and Pavel Sokol carry the milk up.");
  assert.ok(retimed("Milk comes at 10:30 today.", milk.action, children) && !retimed("Lunch is at 12:30 today.", milk.action, children));
  let asked = 0;
  const out = await split("teacher", "Milk comes at 10:30 today.", "2027-02-03", [milk], { update: () => asked++ ? { changed: [{ number: 1, text: "At 10:30, Nora Delaney and Pavel Sokol carry the milk up." }] } : { changed: [] }, cards: [{ kind: "today", child: "", action: "Milk comes at 10:30 today." }] });
  assert.ok(out.some((c) => c.replaces.includes("a") && /10:30, Nora/.test(c.action)));
});
test("two hours that cannot both be true: the older line gets the new one, a safety line does not", async () => {
  const run = (kind, both) => split("teacher", "Today the milk is late, 10:30.", "2027-02-03", [card("a", "teacher", "At 9:50, Nora Delaney and Pavel Sokol carry the milk up.", { kind })], { both: (i) => ({ both: both || !/9:50/.test(i.older_line) }), cards: [{ kind: "today", child: "", action: "The milk is late today, 10:30." }] });
  assert.ok((await run("useful", false)).some((c) => c.replaces.includes("a") && c.action === "At 10:30, Nora Delaney and Pavel Sokol carry the milk up."));
  assert.deepEqual((await run("useful", true)).flatMap((c) => c.replaces), []);
  assert.deepEqual((await run("safety", false)).flatMap((c) => c.replaces), []);
});
test("as always keeps the room number", async () => {
  const old = card("a", "office", "Ivo Kralj goes to the after-school club in Room 2, not home.", { child: "Ivo Kralj" });
  const out = await split("office", "The club is open again. Ivo goes there as always.", "2027-02-08", [old], { cards: [{ kind: "today", child: "Ivo Kralj", action: "Ivo goes to the club as always." }] });
  assert.deepEqual(out.map((c) => [c.action, c.replaces]), [[old.action, ["a"]]]);
});
test("partners again, and the old line ends", () => {
  assert.ok(turnedPair("Otis and Jasper can be partners from now on.", "Otis Varley and Jasper Quill are not partners in PE.", children));
});
test("the taxi does not wait when nobody leaves, and a place for medicine stays", async () => {
  const text = "Pavel's appointment is cancelled. He stays until the end.", cards = [{ kind: "today", child: "Pavel Sokol", action: "Pavel stays until the end of the day today." }];
  const old = card("a", "office", "Pavel leaves at 12:10 every Thursday. The taxi waits at the front gate.", { child: "Pavel Sokol", days: ["Thursday"] });
  const out = await split("office", text, "2027-02-04", [old], { cards, both: () => ({ both: false }), still: () => ({ wrong: [1] }) });
  assert.ok(out.some((c) => c.replaces.includes("a")) && !out.some((c) => /taxi/.test(c.action)));
});
test("advice inside a line goes, what the note says stays", () => {
  const cut = (action, note) => trimmed(action, note, children);
  assert.equal(cut("Warn Milo before any loud noise. Tell him 'There will be a loud noise now.'", "Loud bangs scare Milo, warn him before any noise."), "Warn Milo before any loud noise.");
  assert.equal(cut("Otis arrives at 9:30 today. Mark him present when he comes.", "Otis Varley comes at 9:30 today."), "Otis arrives at 9:30 today.");
  assert.equal(cut("Men are drilling in the corridor. Keep children away from this area.", "Men are drilling in the corridor."), "Men are drilling in the corridor.");
  const own = "Only Mrs. Quill collects Jasper. If anybody else comes for Jasper, keep Jasper with you and ring the office.";
  assert.equal(cut(own, "Only the grandmother, Mrs. Quill, collects Jasper."), own);
});
test("with whom a child leaves is safety, whatever a model calls it", () => {
  const kind = (action, text) => tidy([{ kind: "useful", child: "Otis Varley", action }], { note: "n", from: "office", date: "", text, children, called: "the office" })[0].kind;
  assert.equal(kind("Otis goes home with Mr. Ansah.", "Otis goes home with Mr. Ansah."), "safety");
  for (const t of ["Only Mrs. Varley may collect Otis.", "His aunt collects him today.", "Otis walks home alone at 2:45.", "His mother picks him up at 1:30."]) assert.equal(kind(t, `Otis: ${t}`), "safety", t);
  for (const t of ["Otis collects the books.", "Otis collects her cup.", "Mr. Osei takes Otis for reading at 9:45."]) assert.equal(kind(t, t), "useful", t);
});
