// What the fifth set of mornings showed, each mistake with its own test.
import test from "node:test";
import assert from "node:assert/strict";
import { decide, aloneNow, keepAway, onHisOwn, takesOver, untold, allClear, bothNames, broken, meets, moved, moveHour, noGuess, notOurs, orphaned, recoloured, REASONS, unshared, rightNames, unnamed, ownLesson, withMe } from "../src/rules.js";
import { School } from "../src/school.js";

const children = ["Anouk Visser", "Tomasz Zielinski", "Wanda Kowal", "Uma Krishnan", "Katya Petrova", "Pedro Alves", "Leif Hansen", "Nils Bergman", "Orla Byrne", "Emeka Nwosu", "Flora Jessop", "Yusuf Demir", "Viktor Orlov", "Sofie Jensen", "Desmond Achebe"];
const desks = { nurse: { called: "the nurse" }, teacher: { called: "the class teacher" }, office: { called: "the office" } };
const card = (id, from, action, more = {}) => ({ id, note: id, from, kind: "useful", child: "", date: "", days: [], activity: "", action, replaces: [], ...more });
const split = (who, text, date, cards, answers, others = []) => new School({ klass: { children, desks }, meko: {}, packs: {}, ask: async (s, i) => "older_line" in i ? answers.both?.(i) ?? { both: true } : "older_sentences" in i ? answers.still?.(i) ?? { wrong: [] }
  : "older_instructions" in i ? answers.update?.(i) ?? { changed: [] } : "existing_cards" in i ? { cards: typeof answers.cards === "function" ? answers.cards(i) : answers.cards } : { action: answers.second || "" } }).split(who, "n", text, date, cards, "", others);
const ended = (out) => out.flatMap((c) => c.replaces).sort();

test("the same rule as always, in another place: the new place is said", async () => {
  const old = card("a", "nurse", "Take the orange case with you whenever the class leaves the building. Anouk's pen is inside.", { kind: "safety", child: "Anouk Visser" });
  const [c] = await split("nurse", "Anouk's orange case is at the pharmacy. Today her pen is in the clear bag on my door, same rule as always.", "2027-02-04", [old], { still: (i) => ({ wrong: i.older_sentences.filter((x) => /orange/.test(x.text)).map((x) => x.number) }), cards: [{ kind: "safety", child: "Anouk Visser", action: "Anouk's pen is in the clear bag on the nurse's door today.", replaces: ["c1"] }] });
  assert.match(c.action, /clear bag/);
  assert.match(c.action, /wherever the class goes/);
  assert.doesNotMatch(c.action, /orange/);
});
test("a message nobody could read is not shown to a model, and gets no new number", async () => {
  let shown;
  const old = card("a", "nurse", "The nurse left a message that could not be read safely. Ring before the bell.", { kind: "safety", unread: true });
  const out = await split("nurse", "I have a new extension. Phone me on 47.", "", [old], { cards: (i) => { shown = i.existing_cards; return [{ kind: "useful", child: "", action: "The nurse's new extension is 47." }]; } });
  assert.deepEqual([shown, ended(out)], [[], []]);
});
test("a broken sharpener sharpens nothing, a lamp burns out, a choir is off", async () => {
  assert.deepEqual(broken("The lamp in the corner has burnt out. Pedro takes the seat by the window."), ["lamp"]);
  assert.deepEqual(broken("No choir today, the teacher is ill."), ["choir"]);
  assert.deepEqual(broken("Viktor bit through his ring."), ["ring"]);
  const gone = async (text, date, old, action) => ended(await split("teacher", text, date, [old], { cards: [{ kind: "today", child: "", action }] }));
  assert.deepEqual(await gone("The sharpener is broken. New pencils are in my top drawer.", "", card("a", "teacher", "Leif sharpens the pencils before the first lesson.", { child: "Leif Hansen" }), "New pencils are in the teacher's top drawer."), ["a"]);
  assert.deepEqual(await gone("No choir today, the teacher is ill.", "2027-02-04", card("a", "teacher", "On Thursdays at 11:30, Nils Bergman and Orla Byrne go to choir practice.", { days: ["Thursday"] }), "No choir today."), ["a"]);
});
test("a new hour or colour reaches the older line without a model, and after lunch is another matter", async () => {
  assert.equal(moveHour("Choir is at 12:15 today, in the big hall.", "On Thursdays at 11:30, Nils and Orla go to choir practice.", children), "On Thursdays at 12:15, Nils and Orla go to choir practice.");
  assert.equal(moveHour("Lunch is at 12:30 today.", "At 1:15, after lunch, Uma tidies.", children), "");
  assert.equal(moveHour("Lunch is at 12:30 today.", "Choir is at 11:30.", children), "");
  assert.equal(recoloured("Badges are red this week, the yellow ones have run out.", "All visitors must wear a yellow badge."), "All visitors must wear a red badge.");
  assert.equal(recoloured("The doors are green.", "All visitors must wear a yellow badge."), "");
  const out = await split("teacher", "Milk comes at 10:30 today.", "2027-02-03", [card("a", "teacher", "At 9:50, Nils and Orla carry the milk up.", { kind: "safety" })], { cards: [{ kind: "today", child: "", action: "Milk comes at 10:30 today." }] });
  assert.deepEqual(ended(out), []);
});
test("two who shared a box have one each", () => {
  const old = "Emeka Nwosu and Flora Jessop share the red box of crayons, there is only one.";
  assert.ok(unshared("I found a second box of crayons. Flora has the green one now, Emeka keeps the red one.", old, children));
  assert.ok(!unshared("I found a second box of crayons for Flora.", old, children));
});
test("she can do everything again: what she may not do has ended, at that desk and for that child alone", async () => {
  assert.ok(allClear("She can do everything like the others.") && !allClear("She can do everything but PE, no jumps.".replace("everything", "most things")));
  const old = [card("a", "nurse", "Never pull at Katya's clothes. She must not lie on her belly.", { kind: "safety", child: "Katya Petrova" }), card("b", "nurse", "Sofie does not jump.", { kind: "safety", child: "Sofie Jensen" })];
  const other = [card("c", "office", "Only her aunt collects Katya.", { kind: "safety", child: "Katya Petrova" })];
  assert.deepEqual(ended(await split("nurse", "Katya's tube is out. She can do everything like the others.", "", old, { cards: [{ kind: "useful", child: "Katya Petrova", action: "Katya can do everything like the others." }] }, other)), ["a"]);
});
test("another desk's line about a child does not end for news about something else", async () => {
  assert.ok(!meets("Tomasz manages on his own now. Wanda can get on with her work.", "Wanda leaves at 1:20 on Fridays for her violin lesson.", children));
  assert.ok(meets("Yara stays until the end today.", "At 9:20 her aunt collects Yara.", children));
  const out = await split("office", "Lucia is in Room 30 now. Pedro waits for her there.", "", [], { both: () => ({ both: false }), cards: [{ kind: "useful", child: "Pedro Alves", action: "Pedro waits for his sister Lucia in Room 30." }] }, [card("a", "teacher", "Leave the lamp in the corner on for Pedro to read under.", { child: "Pedro Alves" })]);
  assert.deepEqual(ended(out), []);
});
test("he manages on his own now: nobody explains any more", async () => {
  const out = await split("teacher", "Tomasz manages on his own now. Wanda can get on with her work.", "", [card("a", "teacher", "Tomasz Zielinski speaks Polish at home. Wanda Kowal explains things to him when he looks lost.")], { both: () => ({ both: false }), still: () => ({ wrong: [2] }), cards: [{ kind: "useful", child: "", action: "Tomasz manages on his own now. Wanda can get on with her work." }] });
  assert.ok(ended(out).includes("a") && !out.some((c) => /explains/.test(c.action)));
});
test("a model that loses count does not put one child's line in another's place", async () => {
  const old = [card("a", "teacher", "Tomasz Zielinski speaks Polish at home. Wanda Kowal explains things to him.", { child: "Tomasz Zielinski" }), card("b", "teacher", "Uma Krishnan tidies the book corner after lunch.", { child: "Uma Krishnan" })];
  const out = await split("teacher", "Uma is the class speaker now. Sofie tidies the book corner instead.", "", old, { update: (i) => ({ changed: [{ number: i.older_instructions.findIndex((x) => /tidies/.test(x.text)) + 1, text: "Uma Krishnan speaks Polish at home. Wanda Kowal explains things to him." }] }), cards: [{ kind: "useful", child: "Uma Krishnan", action: "Uma is the class speaker now." }, { kind: "useful", child: "Sofie Jensen", action: "Sofie tidies the book corner." }] });
  assert.ok(!out.some((c) => /Polish/.test(c.action)));
  assert.deepEqual(ended(out), ["b"]);
});
test("a grown-up at the side door is not sent home with Yusuf", async () => {
  let asked = 0;
  await split("office", "The side door does not lock. Send a grown-up with anybody who goes that way.", "", [card("a", "office", "Yusuf goes home with his neighbour, Mrs. Aydin.", { kind: "safety", child: "Yusuf Demir" })], { update: () => { asked++; return { changed: [] }; }, cards: [{ kind: "safety", child: "", action: "Send a grown-up with anybody who uses the side door." }] });
  assert.equal(asked, 0);
});
test("small things a model adds are taken out", () => {
  assert.equal(noGuess("Desmond does the weather chart today instead of writing the date on the board.", "Desmond does the weather chart today."), "Desmond does the weather chart today.");
  assert.equal(noGuess("Swim instead of PE today.", "We swim instead of PE today."), "Swim instead of PE today.");
  assert.equal(notOurs("Children may use the side door alone. The office has a new lock for it.", "The side door has a new lock. Children may use it alone.", "the office"), "Children may use the side door alone.");
  assert.equal(notOurs("Viktor may fetch it. The nurse has a new ring.", "I have a new one, he can fetch it.", "the nurse"), "Viktor may fetch it. The nurse has a new ring.");
  assert.equal(orphaned("Leif waters the plants. One pinch, in the morning.", ["Leif feeds the fish. One pinch, in the morning."], children), "Leif waters the plants.");
  assert.equal(orphaned("Leif feeds the birds. One pinch, in the morning.", ["Leif feeds the fish. One pinch, in the morning."], children), "Leif feeds the birds. One pinch, in the morning.");
  assert.equal(bothNames("Nils stays here today.", "Nils and Orla stay here.", children), "Nils and Orla stay here today.");
  for (const t of ["Her brace is under her clothes.", "She takes blood thinners."]) assert.ok(REASONS.test(t), t);
});
test("what sets an allergy off is kept away, and the word is not said", async () => {
  assert.equal(keepAway("Anouk Visser is allergic to bee stings.", children), "Keep bee stings away from Anouk.");
  const out = await split("nurse", "Anouk Visser is allergic to bee stings. Her pen is in the orange case, and the case goes with you whenever the class leaves the building.", "", [], { cards: [{ kind: "safety", child: "Anouk Visser", action: "Take the orange case with you whenever the class leaves the building. Anouk's pen is inside." }] });
  assert.deepEqual(out.map((c) => [c.kind, c.action, Boolean(c.unread)]), [["safety", "Take the orange case with you whenever the class leaves the building. Anouk's pen is inside.", false], ["safety", "Keep bee stings away from Anouk.", false]]);
});
test("let her sit is an order", () => {
  const note = "Katya sometimes faints when she stands for long. Let her sit, and if she goes down, lift her legs.";
  assert.equal(untold(note, "If Katya faints, lift her legs.", children).length, 1);
  assert.deepEqual(untold(note, "If Katya stands for long, let her sit. If she faints, lift her legs.", children), []);
});
test("help that is over, a door that is safe, and a job another child has now", async () => {
  const text = "Tomasz manages on his own now. Wanda can get on with her work.";
  assert.ok(onHisOwn(text, "Wanda Kowal explains things to Tomasz Zielinski when he looks lost.", children));
  assert.ok(!onHisOwn(text, "Wanda Kowal and Tomasz Zielinski carry the milk.", children));
  const door = "The side door has a new lock. Children may use it alone.";
  assert.ok(aloneNow(door, "Always send a grown-up with anybody who uses the side door.", children));
  for (const t of ["Children do not use the lift without an adult.", "Always send a grown-up with Yusuf at the side door."]) assert.ok(!aloneNow(door, t, children), t);
  const uma = "Uma is the class speaker now. Sofie tidies the book corner instead.";
  assert.ok(takesOver("Sofie tidies the book corner after lunch.", "Uma Krishnan tidies the book corner after lunch.", uma, "", children));
  assert.ok(!takesOver("Sofie tidies the book corner.", "Uma Krishnan tidies the paint table.", uma, "", children));
  assert.ok(!takesOver("Sofie waters the plants.", "Uma Krishnan feeds the fish.", uma, "", children));
  assert.ok(!takesOver("Sofie tidies the book corner.", "Uma Krishnan tidies the book corner.", "Sofie tidies the book corner today too.", "2027-02-02", children));
});
test("a pen that moved does not take the bee stings with it", () => {
  const now = "Anouk's pen is in the clear bag on the nurse's door today.";
  assert.equal(moved(now, now, "Keep bee stings away from Anouk.", children), null);
  assert.ok(moved(now, now, "Anouk's pen is in the orange case.", children));
});
test("with me is with the nurse, a surname is not made up, and no child is passed over", async () => {
  assert.equal(withMe("Keep Katya with you at break.", "Katya stays in with me at break.", "the nurse"), "Keep Katya with the nurse at break.");
  assert.equal(withMe("Take it with you.", "The case goes with you.", "the nurse"), "Take it with you.");
  assert.equal(rightNames("Pedro Khan stirs.", "Pedro stirs.", children), "Pedro Alves stirs.");
  for (const ok of ["Pedro Alves stirs.", "On Friday Pedro stirs."]) assert.equal(rightNames(ok, "Pedro stirs.", children), ok);
  const text = "Desmond has a sprained wrist. Katya writes the date today.";
  assert.deepEqual(unnamed(text, "Desmond does not write the date today.", children), ["Katya writes the date today."]);
  for (const t of ["Desmond has a cold. Katya is ill.", "Desmond is off. Katya has asthma."]) assert.deepEqual(unnamed(t, "Desmond rests.", children), [], t);
  const out = await split("teacher", text, "2027-02-03", [], { cards: [{ kind: "today", child: "Desmond Achebe", action: "Desmond does not write the date on the board today." }] });
  assert.deepEqual(out.map((c) => [c.child, c.action]), [["Desmond Achebe", "Desmond does not write the date on the board today."], ["Katya Petrova", "Katya writes the date today."]]);
});
test("a line written again without its reason still says who it is about", async () => {
  const school = new School({ klass: { children, desks }, meko: {}, packs: {}, ask: async (s, i) => "existing_cards" in i ? { cards: [{ kind: "safety", child: "", action: "Katya needs help with her coat after her surgery." }] } : "must_not_say" in i ? { action: "If she needs help with her coat, help her." } : {} });
  const [c] = await school.split("nurse", "n", "Katya Petrova had surgery in December. She needs help with her coat.", "", []);
  assert.equal(c.action, "Katya Petrova: If she needs help with her coat, help her.");
});
test("a fuller line never swallows where a thing is, or that it goes along with the class", () => {
  const line = (id, action) => ({ ...card(id, "nurse", action, { kind: "safety", child: "Anouk Visser" }), note: "n" });
  const said = (...c) => decide(c, "2027-02-01", []).said.map((x) => x.id);
  assert.deepEqual(said(line("a", "No nuts on Anouk's table. Keep Anouk's pen in the white box on the teacher's desk."), line("b", "The white box with Anouk's pen goes wherever the class goes. No nuts or nut products are on Anouk's table.")), ["a", "b"]);
  assert.deepEqual(said(line("a", "No nuts on Anouk's table. Keep her red bag with her pen on the hook by the door."), line("b", "The red bag with Anouk's pen goes wherever the class goes.")), ["a", "b"]);
  assert.deepEqual(said(line("a", "Anouk's pen is in the white box on the teacher's desk."), line("b", "Anouk's pen is in the white box on the teacher's desk. Take it wherever the class goes.")), ["b"]);
});
test("whatever was taken out on the way, she still has a name", async () => {
  const note = "Katya had an operation and her family does not want it talked about. She needs help with her coat.";
  const [c] = await split("nurse", note, "", [], { cards: [{ kind: "safety", child: "", action: "Do not talk about Katya's arm. If she needs help with her coat, help her." }] });
  assert.match(c.action, /Katya/);
  assert.match(c.action, /coat/);
  assert.equal(c.child, "Katya Petrova");
});
test("what a substitute learned is not lost, and still says who it is about", async () => {
  const text = "Group B starts much faster when Katya reads the first line aloud with them.";
  for (const cards of [[{ kind: "private", child: "", action: "" }], [{ kind: "useful", child: "", action: "Read the first line aloud with Group B to help them start faster." }]]) {
    const school = new School({ klass: { children, desks }, meko: {}, packs: {}, ask: async (s, i) => "existing_cards" in i ? { cards } : { action: "" } });
    assert.deepEqual((await school.split("teacher", "n", text, "", [], "Maya Brooks")).map((c) => [c.kind, c.child, c.action, c.learnedBy]), [["useful", "Katya Petrova", text, "Maya Brooks"]]);
  }
  for (const t of ["Katya works better alone since her operation.", "Katya cried in my lesson.", "I think Katya works better alone.", "Katya was sad today."]) assert.ok(!ownLesson(t, [], children), t);
  assert.ok(!ownLesson(text, ["Let Katya read the first line aloud with Group B."], children));
});
