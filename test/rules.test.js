import test from "node:test";
import assert from "node:assert/strict";
import { hushed, unhushed, unasked, guessed, ends, moved, putRight, settled, asksSomething, approver, decide, inOrder, isPrivateQuestion, lostParts, REASONS, tidy, along, bothNames, newPlace, onlyNewPlace, touches, untold, bare, once, notPinned, sayOnce } from "../src/rules.js";

const children = ["Leo Marsh", "Noah Bennett", "Mia Dunn", "Ethan Cole", "Jack Reyes"];
const about = (over) => ({ note: "N1", from: "nurse", date: "", text: "", children, called: "the nurse", ...over });
const card = (over) => ({ id: "x", from: "nurse", kind: "safety", child: "", date: "", action: "Do it.", days: [], activity: "", replaces: [], learnedBy: "", ...over });

test("a note no model could read becomes a call, never silence", () => {
  for (const raw of [undefined, [], [{ kind: "absent", child: "Carol" }]]) {
    const [c] = tidy(raw, about());
    assert.equal(c.kind, "safety");
    assert.match(c.action, /The nurse left a message.*Ring before the bell/);
  }
});
test("this morning's news is true today, whatever day the model wrote", () => {
  const [c] = tidy([{ kind: "useful", action: "Lunch is at 12.", days: ["Monday"], activity: "pe" }], about({ date: "2027-01-12", text: "Lunch is at 12" }));
  assert.deepEqual([c.kind, c.days, c.activity], ["today", [], ""]);
});
test("a day limit counts only when the note says it", () => {
  const raw = [{ kind: "safety", action: "Send him down.", days: ["Monday", "Friday"] }];
  assert.deepEqual(tidy(raw, about({ text: "every Monday please" }))[0].days, ["Monday"]);
});
test("a line carries the child's name", () => {
  assert.equal(tidy([{ kind: "safety", child: "Leo Marsh", action: "No nuts on his table." }], about())[0].action, "Leo Marsh: No nuts on his table.");
});
test("safety gives way only to news about the same child, and stays safety", () => {
  const existing = { c1: card({ id: "old", child: "Leo Marsh", action: "Leo's red bag with the injector is by the door." }) };
  const same = tidy([{ kind: "today", child: "Leo Marsh", action: "Leo's bag with the injector is on the desk.", replaces: ["c1"] }], about({ date: "2027-01-11", existing }))[0];
  assert.deepEqual([same.kind, same.replaces], ["safety", ["old"]]);
  assert.deepEqual(tidy([{ kind: "today", child: "", action: "The bag with the injector is gone.", replaces: ["c1"] }], about({ existing }))[0].replaces, []);
  assert.deepEqual(tidy([{ kind: "private", child: "Leo Marsh", replaces: ["c1"] }], about({ existing }))[0].replaces, []);
  assert.deepEqual(tidy([{ kind: "useful", child: "Leo Marsh", action: "Leo is fine with nuts.", replaces: ["c1"] }], about({ existing, learnedBy: "Maya" }))[0].replaces, []);
});
test("the same instruction about two children is said once", () => {
  const raw = [{ kind: "safety", action: "Seat Ethan Cole and Jack Reyes apart." }, { kind: "safety", action: "Seat Jack Reyes and Ethan Cole apart." }];
  assert.equal(tidy(raw, about()).length, 1);
});
test("decide: absent, replaced, private, other days, lessons from tomorrow on", () => {
  const cards = [card({ id: "a", child: "Leo Marsh" }), card({ id: "b", kind: "absent", child: "Leo Marsh", date: "2027-01-11" }), card({ id: "c" }), card({ id: "d", date: "2027-01-11", replaces: ["c"] }),
    card({ id: "e", kind: "private" }), card({ id: "f", days: ["Tuesday"] }), card({ id: "g", activity: "pe" }), card({ id: "h", kind: "useful", learnedBy: "Maya", since: "2027-01-11" })];
  const day = decide(cards, "2027-01-11", ["art"]);
  assert.deepEqual([day.said, day.kept, day.left].map((l) => l.map((c) => c.id)), [["d"], ["e"], ["a", "c", "f", "g"]]);
  assert.deepEqual(decide(cards, "2027-01-18", ["art"]).said.map((c) => c.id), ["a", "c", "h"]);
});
test("safety comes first, this morning's before the standing", () => {
  assert.deepEqual(inOrder([card({ id: 1, kind: "today", date: "d" }), card({ id: 2 }), card({ id: 3, date: "d" }), card({ id: 4, kind: "useful" })]).map((c) => c.id), [3, 2, 1]);
});
test("questions about a child's reasons are private, others are not", () => {
  for (const q of ["Why can't Noah's father pick him up?", "What is wrong with Leo?", "Is Mia seeing a counsellor?"]) assert.ok(isPrivateQuestion(q, children), q);
  for (const q of ["Who collects Noah?", "Why is the bell early?", "Where are the maths books?"]) assert.ok(!isPrivateQuestion(q, children), q);
});
test("the reason words leave ordinary school words alone", () => {
  for (const s of ["Keep the tables separate.", "The air conditioning is loud.", "Line up in the courtyard."]) assert.ok(!REASONS.test(s), s);
});
test("a note its writer keeps stays, unless a child could be hurt", () => {
  const text = "Free breakfast is arranged for Mia. Staff in class do not need this.";
  assert.deepEqual(tidy([{ kind: "useful", child: "Mia Dunn", action: "Mia has free breakfast." }, { kind: "private" }], about({ text })).map((c) => [c.kind, c.action]), [["private", ""]]);
  assert.equal(tidy([{ kind: "safety", action: "Mia goes with an adult." }], about({ text }))[0].kind, "safety");
});
test("a lesson about a child with a safety card goes to the desk that holds it", () => {
  const cards = [card({ child: "Leo Marsh" }), card({ from: "office", action: "Only Carol may collect Noah." })];
  assert.equal(approver("Leo can have peanut bars", cards, children), "nurse");
  assert.equal(approver("Noah left early with a neighbour", cards, children), "office");
  assert.equal(approver("Group B likes the window", cards, children), "teacher");
});
test("what is due on this weekday comes before what always helps", () => {
  const cards = [card({ id: "a", kind: "useful" }), card({ id: "b", kind: "useful", days: ["Monday"] })];
  const { said } = decide(cards, "2027-01-11", []);
  assert.deepEqual(inOrder(said).map((c) => [c.id, c.why]), [["b", "due today"]]);
});
test("a model cannot make an unrelated instruction disappear", () => {
  const existing = { c1: card({ id: "seats", kind: "useful", action: "Seat Ethan Cole and Jack Reyes in different areas of the classroom." }), c2: card({ id: "maths", kind: "useful", action: "Maths books are in the blue crate." }) };
  assert.deepEqual(tidy([{ kind: "useful", action: "Turn on the wall switch behind the door before using the projector.", replaces: ["c1", "c2"] }], about({ existing }))[0].replaces, []);
  assert.deepEqual(tidy([{ kind: "useful", action: "Maths books are now in the green crate.", replaces: ["c2"] }], about({ existing }))[0].replaces, ["maths"]);
});
test("one instruction under two kinds is said once, as safety", () => {
  const raw = [{ kind: "today", action: "Line up at the north gate at 10:15." }, { kind: "safety", action: "At 10:15 line up at the north gate." }];
  assert.deepEqual(tidy(raw, about({ date: "2027-01-11" })).map((c) => c.kind), ["safety"]);
});
test("what a new instruction leaves out of the old one is found", () => {
  const old = "Leo Marsh: No food containing nuts on his table. His adrenaline injector is in the red bag by the door.";
  assert.deepEqual(lostParts(old, "Leo's adrenaline injector is in the white box today.", children), ["Leo Marsh: No food containing nuts on his table."]);
  assert.deepEqual(lostParts(old, "No food with nuts on Leo's table. His adrenaline injector is in the white box.", children), []);
});
test("a drill is called a drill", () => {
  const about1 = about({ date: "2027-01-11", text: "Fire drill at 10:15, north gate." });
  assert.equal(tidy([{ kind: "today", action: "At 10:15 line up at the north gate." }], about1)[0].action, "Fire drill: At 10:15 line up at the north gate.");
  assert.equal(tidy([{ kind: "today", action: "Fire drill at 10:15, north gate." }], about1)[0].action, "Fire drill at 10:15, north gate.");
});
test("a note that gave its instruction is not also counted as kept", () => {
  assert.deepEqual(tidy([{ kind: "private", child: "Noah Bennett" }, { kind: "safety", child: "Noah Bennett", action: "Only Carol may collect Noah." }], about()).map((c) => c.kind), ["safety"]);
});
test("a drill that takes the green sheet does not cancel attendance on the green sheet", () => {
  const existing = { c1: card({ id: "att", kind: "useful", action: "Send attendance on the green sheet down to the office with two children by 8:20 every day." }) };
  const raw = [{ kind: "safety", action: "Fire drill: At 10:15, line up Room 12 at the north gate and take the green sheet.", replaces: ["c1"] }];
  assert.deepEqual(tidy(raw, about({ from: "office", date: "2027-01-11", existing }))[0].replaces, []);
});
test("a child said to be away and then here gets every safety line back", () => {
  const cards = [card({ id: "a", child: "Leo Marsh" }), card({ id: "b", kind: "absent", child: "Leo Marsh", date: "2027-01-11", at: "1" }), card({ id: "c", kind: "back", child: "Leo Marsh", date: "2027-01-11", at: "2" })];
  assert.deepEqual(decide(cards.slice(0, 2), "2027-01-11", []).away, ["Leo Marsh"]);
  const day = decide(cards, "2027-01-11", []);
  assert.deepEqual([day.away, day.said.map((c) => c.id)], [[], ["a"]]);
});
test("a hurried hand writes names small, and a name that is a word is not found in one", () => {
  assert.ok(isPrivateQuestion("why cant noah go with his dad", children));
  assert.ok(!isPrivateQuestion("why will the bell ring early", [...children, "Will Hobbs"]));
  assert.ok(isPrivateQuestion("Why is Will away so often?", [...children, "Will Hobbs"]));
});
test("an instruction with a reason beside it is noticed; a record is not one", () => {
  assert.ok(asksSomething("Please never call on Ivy to read aloud. They laughed at her."));
  assert.ok(asksSomething("No photos of Nina, not for anything."));
  assert.ok(!asksSomething("Mia sees someone on Fridays. For my records only, nobody in class needs to do anything."));
});
test("the same words about one child in a fuller line are said once", () => {
  const nuts = card({ id: "a", child: "Leo Marsh", action: "Leo Marsh: No food containing nuts on his table." });
  const both = card({ id: "b", child: "Leo Marsh", date: "2027-01-11", action: "Leo Marsh: Injector in the white box. No food containing nuts on his table." });
  assert.deepEqual(decide([nuts, both], "2027-01-11", []).said.map((c) => c.id), ["b"]);
  assert.deepEqual(decide([nuts, { ...both, kind: "useful" }], "2027-01-11", []).said.length, 2);
});
test("a note about one child does not carry an old card about another", () => {
  const existing = { c1: card({ id: "n", child: "Noah Bennett", action: "Only Carol Bennett may collect Noah at three." }) };
  const raw = [{ kind: "safety", action: "Leo's bag is on the desk." }, { kind: "safety", child: "Noah Bennett", action: "Only Carol Bennett may collect Noah today at three." }];
  assert.deepEqual(tidy(raw, about({ date: "2027-01-11", text: "Leo's bag is on the desk today.", existing })).map((c) => c.action), ["Leo's bag is on the desk."]);
});
test("three notes a desk could not have read ask for one call", () => {
  const lost = (id, from) => card({ id, from, unread: true, action: "Ring before the bell." });
  assert.deepEqual(decide([lost("a", "nurse"), lost("b", "nurse"), lost("c", "office")], "2027-01-11", []).said.map((c) => c.id), ["a", "c"]);
});
test("a thing that moved keeps one place", () => {
  const before = "Leo's injector is in the red bag on the hook by the door.";
  assert.equal(newPlace("Leo's injector is in the white box on the desk today, not in his red bag on the hook by the door.", before), "Leo's injector is in the white box on the desk today.");
  assert.equal(newPlace("Leo's injector is in the white box, not in reach of the others.", before), "Leo's injector is in the white box, not in reach of the others.");
});
test("an order no card carries is found, one in other words is not", () => {
  const kids = ["Tariq Nasser"], note = "Tariq has sickle cell. He needs a drink every hour and must not run about in the cold. If he says his legs hurt, ring me on 21 at once.";
  assert.deepEqual(untold(note, "Give Tariq a drink every hour. If his legs hurt, call 21.", kids), ["must not run about in the cold."]);
  assert.deepEqual(untold(note, "Give Tariq a drink every hour. No running in cold weather. If his legs hurt, call 21.", kids), []);
  assert.deepEqual(untold("For my records only, do not discuss it. He must rest.", "", kids), []);
});
test("the second child of a pair is not lost", () => {
  const kids = ["Una Price", "Bo Lane", "Kit Moss"];
  assert.equal(bothNames("Una arrives at 8:40. Do not mark her late.", "Una and Bo come with Mr. Hay at 8:40.", kids), "Una and Bo arrives at 8:40. Do not mark her late.");
  assert.equal(bothNames("Una sits by the door.", "Una sits by the door and Bo by the window.", kids), "Una sits by the door.");
});
test("a word that names a thing is no timetable", () => {
  const about = { note: "n", from: "teacher", date: "", children: ["Bo Lane"], called: "the class teacher" };
  const of = (text, activity) => tidy([{ kind: "safety", child: "Bo Lane", action: text, activity }], { ...about, text })[0].activity;
  assert.equal(of("Keep the art tray away from Bo.", "art"), "");
  assert.equal(of("Bo needs an apron before art.", "art"), "art");
  assert.equal(of("Bo does not climb in PE.", "pe"), "pe");
});
test("news reaches the older line it may change, and only that", () => {
  const kids = ["Bo Lane"];
  assert.ok(touches("My number is 31 now, 6 is the kitchen.", "If Bo falls, ring the nurse on 6.", kids));
  assert.ok(touches("The lift is broken.", "Bo takes the lift with a friend.", kids));
  assert.ok(!touches("The lift is broken.", "Lunch numbers go down by 9:15.", kids));
  assert.equal(newPlace("Bo comes at 12:40, not 11:15.", "Bo comes at 11:15."), "Bo comes at 12:40.");
  assert.equal(newPlace("If Bo shakes, do not hold him, and call 131.", "Do not hold him and call 114."), "If Bo shakes, do not hold him, and call 131.");
  assert.equal(newPlace("The keys are in the pot, they were moved from the tin.", "The keys are in the tin."), "The keys are in the pot.");
});
test("a sentence about the place it left is dropped", () => {
  const before = "Leo's injector is in the red bag on the hook by the door. No nuts on his table.", note = "Leo's red bag had a broken strap. Today his injector is in the white box on the teacher's desk instead.";
  assert.equal(onlyNewPlace("No nuts on Leo's table. His injector is in the white box on the teacher's desk. His red bag stays in the classroom.", before, note, ["Leo Marsh"]), "No nuts on Leo's table. His injector is in the white box on the teacher's desk.");
  assert.equal(onlyNewPlace("His injector is in the white box on the teacher's desk. The red bag stays behind. Take it along.", before, note, ["Leo Marsh"]), "His injector is in the white box on the teacher's desk. Take it along.");
  assert.equal(onlyNewPlace("No nuts on Leo's table.", before, note, ["Leo Marsh"]), "No nuts on Leo's table.");
});
test("what goes with the class is not left behind", () => {
  const kids = ["Leo Marsh"], note = "Nothing with nuts on Leo's table. His injector lives in the red bag on the hook, and it goes wherever the class goes.";
  assert.deepEqual(untold(note, "No nuts on Leo's table. His injector is in the red bag on the hook.", kids), ["it goes wherever the class goes."]);
  assert.deepEqual(untold(note, "No nuts on Leo's table. His injector is in the red bag, take it with the class.", kids), []);
});
test("a thing that moved still goes along", () => {
  assert.equal(along("The injector is in the white box.", "The injector in the red bag goes wherever the class goes."), "The injector is in the white box. Take it along wherever the class goes.");
  assert.equal(along("The injector is in the white box.", "The injector is in the red bag."), "The injector is in the white box.");
});
test("a new number reaches every line of that desk that says whom to ring", () => {
  assert.ok(touches("I have a new number, 26. The old one goes nowhere.", "If the tube comes out, cover it and call 62.", ["Bo Lane"], true));
  assert.ok(!touches("I have a new number, 26. The old one goes nowhere.", "If he turns up, ring 100.", ["Bo Lane"], false));
  assert.ok(!touches("I have a new number, 26. The old one goes nowhere.", "Keep his coat on.", ["Bo Lane"], true));
});
test("where a child lives and who is barred are reasons", () => {
  for (const t of ["A children's home worker collects Bo.", "Bo goes with Dana, a support worker.", "Her mum is not allowed on the site.", "No climbing after her operation."]) assert.ok(REASONS.test(t), t);
  for (const t of ["Bo goes home with Dana Reed.", "Take care in the corridor.", "Balls are not allowed inside.", "Jamal's plaster cast must stay dry."]) assert.ok(!REASONS.test(t), t);
});
test("going home with somebody is not a thing to take along", () => {
  assert.equal(along("Bo goes home with her uncle today.", "Bo goes home with her gran."), "Bo goes home with her uncle today.");
});
test("instead of his red bag: the bag goes too", () => {
  assert.equal(newPlace("Leo's injector is in the white box today instead of his red bag. Take it along.", "The injector is in his red bag."), "Leo's injector is in the white box today. Take it along.");
  assert.equal(newPlace("Use the stairs instead of the lift.", "Lunch is at 12."), "Use the stairs instead of the lift.");
});
test("who takes a child home is never left out", () => {
  const kids = ["Una Price"], note = "Una's stepfather, Karl, may turn up. Una goes with her mother Joan, and if Karl comes ring 100.";
  assert.equal(untold(note, "If Karl comes, ring 100 and lock the door.", kids).length, 1);
  assert.deepEqual(untold(note, "Una goes with Joan. If Karl comes, ring 100.", kids), []);
  assert.deepEqual(untold("Una must not go home with Karl.", "Only Joan takes Una home. If anybody else comes, keep Una with you.", kids), []); // the barred name is not asked for
});
test("a thing that moved is in one place", () => {
  const kids = ["Leo Marsh", "Ava Reed"], note = "Leo's red bag had a broken strap. Today his injector is in the white box on the teacher's desk instead.";
  const fresh = "Leo's injector is in the white box on the teacher's desk today.";
  const one = "Ensure no nuts are on Leo's table. Keep his red bag with adrenaline injector on the hook by the door at all times.", two = "The red bag with Leo Marsh's adrenaline injector goes wherever the class goes.";
  for (const old of [one, two]) {
    const m = moved(note, fresh, old, kids);
    assert.ok(m, old);
    assert.ok(!settled(old, m));
    assert.ok(!settled("Keep his red bag with adrenaline injector on the teacher's desk.", m));
    assert.ok(settled(putRight(old, fresh, m), m), putRight(old, fresh, m));
  }
  assert.equal(putRight(one, fresh, moved(note, fresh, one, kids)), `Ensure no nuts are on Leo's table. ${fresh}`);
  assert.equal(putRight(two, fresh, moved(note, fresh, two, kids)), `${fresh} Take it along wherever the class goes.`);
  const ava = "Before PE, give Ava two puffs of the blue inhaler from the top drawer.", now = "Ava's inhaler is in the nurse's room now.";
  assert.equal(putRight(ava, now, { fresh: ["nurse's room"], stale: ["top drawer"] }), `Before PE, give Ava two puffs of the blue inhaler. ${now}`);
  assert.equal(moved("Leo sits in the front row today.", "Leo is in the front row today.", one, kids), null);
});

test("a card says each sentence once", () => {
  assert.equal(once("No nuts on Leo's table. No nuts on Leo's table. The box goes along."), "No nuts on Leo's table. The box goes along.");
  assert.equal(once("Ring 114."), "Ring 114.");
});

test("a thing that goes along is not said to stay in its place at all times", () => {
  const note = "His adrenaline injector lives in the red bag on the hook by the door, and it goes wherever the class goes.";
  assert.equal(notPinned("Keep his red bag on the hook by the door at all times. It goes wherever the class goes.", note), "Keep his red bag on the hook by the door. It goes wherever the class goes.");
  assert.equal(notPinned("Keep the red bag with you at all times.", note), "Keep the red bag with you at all times.");
  assert.equal(notPinned("Keep the gate key on the hook at all times.", "The gate key stays on the hook."), "Keep the gate key on the hook at all times.");
});

test("the sheet says each thing once, and loses nothing else", () => {
  const kids = ["Leo Marsh", "Ethan Cole", "Jack Reyes", "Sam Ortega"], card = (id, child, action, more) => ({ id, note: "T1", child, action, ...more });
  const out = sayOnce([
    card("a", "Leo Marsh", "No nuts on Leo's table. His injector is in the white box."),
    card("b", "Leo Marsh", "The white box goes wherever the class goes. No nuts on Leo's table."),
    card("c", "", "Ethan Cole and Jack Reyes do not sit together."),
    card("d", "Ethan Cole", "Do not let Ethan Cole sit next to Jack Reyes."),
    card("e", "Ethan Cole", "Ethan Cole must not sit next to Jack Reyes on the bus."),
    card("f", "Sam Ortega", "Ring 114."), card("g", "Leo Marsh", "Ring 114."),
    card("h", "", "Ring before the bell.", { unread: true }), card("i", "", "Ring before the bell.", { unread: true }),
  ], kids);
  assert.deepEqual(out.map((c) => c.id), ["a", "b", "c", "e", "f", "g", "h", "i"]);
  assert.equal(out[1].action, "The white box goes wherever the class goes.");
});

test("nobody reads a model's stars", () => {
  assert.deepEqual(bare({ known: true, ids: ["N1"], answer: "It is **bluefish22**, in `small` letters.", n: 2 }), { known: true, ids: ["N1"], answer: "It is bluefish22, in small letters.", n: 2 });
  assert.equal(bare("2 * 3 ** 4 and a_b__c"), "2 * 3 ** 4 and a_b__c");
});

test("a line never says that something is not to be talked about", () => {
  const cases = {
    "Do not let Hannah Bright climb at recess. If anyone asks about Hannah Bright's shoulder, do not talk about it.": "Do not let Hannah Bright climb at recess.",
    "Help Hannah with her coat, and don't mention her shoulder.": "Help Hannah with her coat.",
    "For Tess Hollis, do not mention her medication.": "",
    "Do not discuss Dylan's weight with him; let him choose his own seat.": "let him choose his own seat.",
    "Do not discuss it with anyone, just pass calls to the office.": "Pass calls to the office.",
    "If Sam falls, call 114, and do not mention his illness.": "If Sam falls, call 114.",
    "At 10:30 send Owen Pike with a partner to the nurse. No one else needs to know why.": "At 10:30 send Owen Pike with a partner to the nurse.",
    "Send Owen to the nurse and do not tell the class why.": "Send Owen to the nurse.",
    "Let Mia sit out, keep it quiet.": "Let Mia sit out.",
    "Avoid talking to Leo about the weekend.": "",
  };
  for (const [from, to] of Object.entries(cases)) { assert.ok(hushed(from), from); assert.equal(unhushed(from), to); }
  for (const t of ["Do not ask her to speak. Give her a whiteboard.", "Do not raise your voice with Sam.", "Do not tell Sam to hurry.", "Keep it on the hook.", "Never leave the door open.", "Talk about the fire drill before it starts.", "Do not share food at Leo's table."]) assert.ok(!hushed(t), t);
});
test("a model's own idea about who comes for a child is not said", () => {
  const line = "If anybody else comes for Lily Chen, keep Lily Chen with you and ring the office.";
  assert.equal(unasked(line, "Lily's parents are divorcing. She may sit in the reading corner."), "");
  assert.equal(unasked(line, "Only her aunt collects Lily."), line);
});
test("a number to ring that nobody wrote is not passed on", () => {
  const say = (a, known) => guessed(a, known, "the nurse");
  assert.equal(say("If Leo eats something with nuts, call 999 at once.", "Nothing with nuts on his table, ever."), "If Leo eats something with nuts, call the nurse at once.");
  assert.equal(say("Do not hold him, and call the nurse on 12 at once.", "ring me on 114"), "Do not hold him, and call the nurse at once.");
  assert.equal(say("Call the nurse at 114 immediately.", "ring me on 114 straight away"), "Call the nurse at 114 immediately.");
  assert.equal(say("Call 999 at once.", "send for an ambulance"), "Call an ambulance at once.");
  for (const t of ["Call the register at 8:20.", "Ring the bell at 10 to 12.", "Call them in after 15 minutes.", "Maths is on page 48."]) assert.equal(say(t, ""), t);
});
test("only news that ends something takes an instruction away", () => {
  for (const t of ["Fire drill at 10:15. Room 12 lines up at the north gate, take the green sheet.", "Photographer at 9, hall first."]) assert.ok(!ends(t), t);
  for (const t of ["The projector is broken.", "No swimming today.", "Attendance goes to the hall instead.", "Mr. Finch is away."]) assert.ok(ends(t), t);
});
