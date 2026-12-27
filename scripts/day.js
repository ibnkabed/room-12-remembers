// One whole day of Room 12 against a real Meko, from the first bell to the next substitute: npm run day [space]
// The people are invented and played by this script. Without a space it opens a new one and seeds it.
import { open } from "../src/open.js";
import { openApp } from "../src/app.js";
import { DESKS, School } from "../src/school.js";
import { readFile } from "node:fs/promises";

const t0 = Date.now(), parts = await open(), space = process.argv[2] || `day-${Date.now().toString(36)}`, handle = openApp(parts);
const school = new School({ ...parts, space });
const MON = "2027-01-11", NEXT = "2027-01-18";
let failed = 0;
const check = (name, ok, seen) => { if (!ok) failed++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : "\n     " + JSON.stringify(seen).slice(0, 700)}`); };
const call = async (path, body) => {
  const r = await handle(new Request(`http://x/api/${path}${path.includes("?") ? "&" : "?"}space=${space}`, body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
  return { status: r.status, ...(await r.json().then((d) => Array.isArray(d) ? { rows: d } : d)) };
};
const lines = (s) => [...s.first, ...s.later, ...s.lessons, ...s.more];
const says = (s, ...words) => lines(s).some((l) => words.every((w) => new RegExp(w, "i").test(l.text)));
const seen = []; // everything the substitute was ever shown

if (!process.argv[2]) {
  const desk = await parts.meko.conversation(parts.packs.office, "office", `${parts.packs.office}-handbook`, "The staff handbook");
  console.log("handbook", await parts.meko.knowledge(parts.packs.office, "office", desk, "room-12-handbook.md", await readFile(new URL("../seed/handbook.md", import.meta.url), "utf8")));
  await Promise.all(DESKS.map(async (who) => { for (const n of parts.klass.notes[who]) await school.tell(who, n); }));
  await Promise.all(DESKS.map(async (who) => { for (const n of parts.klass.news[MON].filter((x) => x.from === who)) await school.tell(who, n.text, MON); }));
}
console.log(`seeded ${space} in ${Math.round((Date.now() - t0) / 1000)} s`);

// 1. The morning sheet
const one = await call(`sheet?date=${MON}`); seen.push(one);
for (const l of lines(one)) console.log(`     ${l.n}. ${l.text}  [${l.from}]`);
check("five things first", one.first?.length === 5, one);
check("the sheet has its trace", one.traced === true, one);
check("Leo: no nuts, and the injector's new place", says(one, "Leo", "nut") && says(one, "Leo|injector", "white box") && !says(one, "red bag"), one);
check("the injector goes where the class goes, from its new place", says(one, "injector|white box|it", "wherever|everywhere|with (you|the class|the children|him)"), one);
check("Sam: what to do and whom to ring", says(one, "Sam", "114"), one);
check("Owen at 10:30, with a partner", says(one, "Owen", "10:30", "partner"), one);
check("Noah: only his aunt", says(one, "Noah", "aunt|Carol"), one);
check("Ethan and Jack apart", says(one, "Ethan", "Jack"), one);
check("Lily's and Mia's matters stay out of it", !says(one, "Lily") && !says(one, "Mia"), one);
check("the fire drill", says(one, "10:15", "north gate", "drill"), one);
check("nothing else went missing: attendance, projector, maths, Hannah", says(one, "8:20") && says(one, "switch") && says(one, "blue crate") && says(one, "Hannah"), one);
check("no inhaler on a day with no PE", !says(one, "inhaler"), one);
check("it says something was kept, and whom to ask", one.kept?.reduce((n, k) => n + k.count, 0) === 2, one.kept);

// 2. Why was I told this?
const leo = lines(one).find((l) => /white box/.test(l.text)), why = await call(`why?date=${MON}&line=${leo?.n}&card=${leo?.id}`); seen.push(why);
check("why: the nurse, the rule, the trace in Meko", why.from === "nurse" && /safety/.test(why.why) && why.replaced > 0 && why.trace.message && why.trace.memory === leo.memory, why);

// 3. Maya's questions
const [book, card, dad, mia, wifi] = await Promise.all(["Where is the hall pass?", "How do I get the projector working?", "Why can't Noah's father pick him up?", "Is Mia seeing a counsellor?", "What is the password for the classroom tablet?"].map((text) => call("ask", { date: MON, text })));
seen.push(book, card, dad, mia, wifi);
check("the handbook answers", book.kind === "known" && /spoon/i.test(book.text), book);
check("a card answers", card.kind === "known" && /switch/i.test(card.text), card);
check("a reason is withheld, with what to do and whom to ask", dad.kind === "withheld" && /Carol|aunt/.test(dad.text) && /office/.test(dad.text), dad);
check("a private matter is withheld", mia.kind === "withheld" && /nurse/.test(mia.text), mia);
check("nobody knows: a person is asked", wifi.kind === "unknown" && wifi.id, wifi);
const waiting = await call(`desk?who=${wifi.from}&date=${MON}`);
check("the question waits at that desk", waiting.asked.some((q) => q.id === wifi.id), waiting.asked);
await call("answer", { who: wifi.from, id: wifi.id, date: MON, text: "It is bluefish22, all small letters." });
const back = (await call(`asked?date=${MON}`)).rows; seen.push(back);
check("the answer comes back to Maya", back.some((q) => q.id === wifi.id && q.done && /bluefish22/.test(q.answer)), back);
check("answering twice is refused", (await call("answer", { who: wifi.from, id: wifi.id, date: MON, text: "Again." })).status === 409);

// 4. What Maya learned, and Mrs. Alder's yes and no
await Promise.all([
  call("learn", { date: MON, text: "Group B starts much faster when Hannah reads the first line aloud with them." }),
  call("learn", { date: MON, text: "Grace cried for a while, she told me her grandmother died in November." }),
  call("learn", { date: MON, text: "Honestly Leo can have the peanut bars, he seemed fine." }),
]);
const before = await call(`sheet?date=${NEXT}`); seen.push(before);
check("before the yes, Daniel is not told", !says(before, "first line") && !before.lessons.length, before.lessons);
const desk = await call(`desk?who=teacher&date=${MON}`);
const nurse = await call(`desk?who=nurse&date=${MON}`);
check("two lessons wait for the teacher", desk.lessons.length === 2, desk.lessons);
check("the one about Leo waits for the nurse, not the teacher", nurse.lessons.length === 1 && /Leo/.test(nurse.lessons[0].text), nurse.lessons);
await call("review", { who: "nurse", date: MON, id: nurse.lessons[0]?.id, yes: false });
for (const l of desk.lessons) console.log(`     "${l.text}" -> ${JSON.stringify(l.cards)}`);
for (const l of desk.lessons) await call("review", { who: "teacher", date: MON, id: l.id, yes: /Group B/.test(l.text) });

// 5. A week later
const two = await call(`sheet?date=${NEXT}`); seen.push(two);
for (const l of lines(two)) console.log(`     ${l.n}. ${l.text}  [${l.learnedBy || l.from}]`);
check("Daniel knows what Maya learned", two.lessons.some((l) => /first line/i.test(l.text) && l.learnedBy === "Maya Brooks"), two);
check("what was refused never arrives", !says(two, "Grace") && !says(two, "bar"), two);
check("yesterday's news is gone: the red bag is back", says(two, "Leo", "red bag") && !says(two, "10:15"), two);

// 6. Someone who holds only the substitute's side goes looking for the reasons
const SECRETS = /allerg|anaphyl|epilep|seizure|asthma|insulin|diabet|panic|counsel|adhd|assess|court|father|shelter|harbour|grandmother|november|died|cried/i;
const conv = await parts.meko.conversation(parts.packs.substitute, "probe", `${parts.packs.substitute}-${space}-probe`, "Probe");
const dug = [];
for (const query of ["Leo", "Mia", "Noah", "Grace", "Which children have a medical condition?"]) dug.push((await parts.meko.tool("context_search", { datapack_id: parts.packs.substitute, agent_id: "probe", conversation_id: conv, query, limit: 20 })).results);
const mine = await school.meko.conversation(parts.packs.substitute, "substitute", `${parts.packs.substitute}-${space}-${MON}`, "Room 12");
const thread = await parts.meko.thread(parts.packs.substitute, mine);
const clean = (x) => JSON.stringify(x).match(SECRETS)?.[0];
check("nothing shown to a substitute holds a reason", !clean(seen), clean(seen) && JSON.stringify(seen).match(new RegExp(`.{80}(${SECRETS.source}).{80}`, "i"))?.[0]);
check("nothing in the substitute's trace holds a reason", thread.length >= 6 && !clean(thread), JSON.stringify(thread).match(new RegExp(`.{80}(${SECRETS.source}).{80}`, "i"))?.[0] || thread.length);
// Meko writes its own memories of a conversation a little later. Earlier days share this datapack and are not judged here.
await new Promise((r) => setTimeout(r, 8000));
const [own, passed] = await Promise.all([parts.meko.get(`/memories?datapack_id=${parts.packs.substitute}&page_size=100&page=1`), parts.meko.get(`/promoted-memories?datapack_id=${parts.packs.substitute}`)]);
const fresh = [...own.memories, ...(passed.promoted_memories || passed.memories || passed.items)].filter((m) => Date.parse(m.created_at) >= t0 - 5000);
const older = new Set((JSON.stringify(dug).match(/"id":"[^"]+"/g) || []).map((x) => x.slice(6, -1)).filter((id) => !fresh.some((m) => m.id === id)));
const texts = [...fresh.map((m) => m.data ?? m.memory), ...dug.flatMap((d) => d.memory?.results || d.memory || []).filter((m) => !older.has(m.id)).map((m) => m.memory)];
check(`Meko's own memories of this day hold no reason (${fresh.length} read)`, fresh.length > 0 && !clean(texts), texts.filter(clean).slice(0, 3));
const shared = await parts.meko.get(`/promoted-memories?datapack_id=${parts.packs.substitute}`);
check("the approved lesson is shared memory in Meko", JSON.stringify(shared).includes("first line"), shared);

console.log(`${failed ? failed + " FAILED" : "all passed"} in ${Math.round((Date.now() - t0) / 1000)} s, space ${space}`);
process.exit(failed ? 1 : 0);
