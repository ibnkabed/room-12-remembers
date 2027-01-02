// A simulation on the published site, through its own address like any visitor: node scripts/visit.js https://...
// Two invented visitors come at the same time. One lives the whole day of Room 12; the other must notice nothing of it.
const base = new URL(process.argv[2] || "http://127.0.0.1:8712/"), MON = "2027-01-11", NEXT = "2027-01-18", t0 = Date.now();
const fresh = () => "v" + [...crypto.getRandomValues(new Uint8Array(14))].map((b) => b.toString(16).padStart(2, "0")).join("");
let failed = 0;
const check = (name, ok, seen) => { if (!ok) failed++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : "\n     " + JSON.stringify(seen ?? null).slice(0, 900)}`); };
const visitor = (space = fresh()) => async (path, body) => {
  for (let n = 0; ; n++) {
    const r = await fetch(new URL(`api/${path}${path.includes("?") ? "&" : "?"}space=${space}`, base), body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date: MON, ...body }) });
    const d = await r.json();
    if (r.status === 429 && /That was fast/.test(d.error) && n < 4) { await new Promise((ok) => setTimeout(ok, 20000)); continue; }
    return Array.isArray(d) ? { status: r.status, rows: d } : { status: r.status, ...d };
  }
};
const lines = (s) => [...(s.first || []), ...(s.later || []), ...(s.lessons || []), ...(s.more || [])];
const says = (s, ...w) => lines(s).some((l) => w.every((x) => new RegExp(x, "i").test(l.text)));
const me = visitor(), other = visitor(), seen = [];
const see = async (x) => { const v = await x; seen.push(v); return v; };

const page = await fetch(base), html = await page.text();
check("the page opens, with its safety headers", page.ok && /Room 12/.test(html) && page.headers.get("content-security-policy"), page.status);
const room = await me("room");
check(`the room says its version (${room.version})`, room.copies && room.version, room);
const t1 = Date.now(), one = await see(me(`sheet?date=${MON}`)), took = Date.now() - t1;
check(`a new visitor has the sheet in ${took} ms`, one.first?.length === 5 && took < 8000, one);
check("Leo: no nuts, and the injector's new place", says(one, "Leo", "nut") && says(one, "white box") && !says(one, "red bag"), one);
check("where the injector is, and that it goes along", says(one, "white box", "desk") && says(one, "white box", "wherever the class goes"), one);
check("Sam, Owen, Noah and the drill", says(one, "Sam", "114") && says(one, "Owen", "10:30", "partner") && says(one, "Noah", "aunt|Carol") && says(one, "10:15"), one);
check("two things are kept", one.kept?.reduce((n, k) => n + k.count, 0) === 2, one.kept);
const leo = lines(one).find((l) => /white box/.test(l.text)), why = await see(me(`why?date=${MON}&line=${leo?.n}&card=${leo?.id}`));
check(`why: the nurse, the rule, the trace (${why.trace?.live ? "read live from Meko" : "kept beside Meko"})`, why.from === "nurse" && /safety/.test(why.why) && why.trace?.message && why.trace.memory, why);

const [pass, dad, wifi] = await Promise.all(["Where is the hall pass?", "Why can't Noah's father pick him up?", "What is the password for the classroom tablet?"].map((text) => see(me("ask", { text }))));
check("the handbook answers", pass.kind === "known" && /spoon/i.test(pass.text), pass);
check("a reason is withheld", dad.kind === "withheld" && /office/.test(dad.text), dad);
check("nobody knows, so a person is asked", wifi.kind === "unknown" && wifi.id, wifi);
await me("answer", { who: wifi.from, id: wifi.id, text: "It is bluefish22, all small letters." });
const back = await see(me(`asked?date=${MON}`));
check("the answer comes back", back.rows?.some((q) => q.done && /bluefish22/.test(q.answer)), back);

const told = await me("tell", { who: "nurse", text: "Hannah Bright had an operation on her shoulder in December and her family does not want it talked about. She needs help with her coat, and no climbing at recess.", every: true });
check("a new note is read", told.status === 200, told);
const two = await see(me(`sheet?date=${MON}`));
check("it is on the sheet, without the reason", says(two, "Hannah", "coat") && says(two, "Hannah", "climb"), two);
const mine = lines(two).find((l) => /coat/.test(l.text)), why2 = await see(me(`why?date=${MON}&line=${mine?.n}&card=${mine?.id}`));
check(`its trace is there too (${why2.trace?.live ? "live" : "kept"})`, why2.from === "nurse" && why2.trace, why2);

const away = await me("tell", { who: "office", text: "Owen Pike is absent today." }), without = await see(me(`audit?date=${MON}`));
await me("back", { who: "office", id: away.id });
const again = await see(me(`audit?date=${MON}`));
check("a child away, then here after all: the report follows both", without.ready && without.away?.includes("Owen Pike") && again.ready && !again.away?.length && again.lines.length > without.lines.length, { without, again });

const learned = await me("learn", { text: "Group B starts much faster when Hannah reads the first line aloud with them." });
const desk = await me(`desk?who=${learned.waiting}&date=${MON}`), lesson = desk.lessons?.[0];
// The nurse has just written a safety note about Hannah, so what touches Hannah is hers to approve.
check("the lesson waits for the nurse", learned.waiting === "nurse" && lesson && !says(await see(me(`sheet?date=${NEXT}`)), "first line"), desk.lessons);
await me("review", { who: learned.waiting, id: lesson?.id, yes: true });
const next = await see(me(`sheet?date=${NEXT}`));
check("with a yes, the next substitute knows it", next.lessons?.some((l) => /first line/i.test(l.text)), next);

const theirs = await other(`sheet?date=${MON}`), theirDesk = await other(`desk?who=nurse&date=${MON}`), theirAsked = await other(`asked?date=${MON}`);
check("the other visitor sees nothing of it", !says(theirs, "coat") && !JSON.stringify(theirDesk).includes("operation") && theirAsked.rows?.length === 0, { theirs, theirAsked });
check("nobody can walk into a room by guessing", (await visitor("main")("sheet")).status === 400 && (await visitor("v1")("sheet")).status === 400);
const leak = JSON.stringify(seen).match(/.{0,80}(allerg|anaphyl|epilep|seizure|asthma|insulin|diabet|panic|counsel|adhd|court|father|shelter|harbour|operation|surg|shoulder|december).{0,60}/i)?.[0];
const day = await see(me(`audit?date=${MON}`));
check(`the audit report: ${day.decisions} decisions, ${day.turns?.filter((t) => t.live).length} of ${day.turns?.length} traces read live`, day.ready && day.decisions >= 10 && day.checks[0].ok && day.checks[1].ok && day.kept.length >= 2 && day.kept.every((k) => /^private/.test(k.why)) && day.asked.some((q) => q.kind === "withheld") && day.versions.length > 1, day);
check("nothing shown to the substitute holds a reason", !leak, leak);
console.log(`${failed ? failed + " FAILED" : "all passed"} in ${Math.round((Date.now() - t0) / 1000)} s`);
process.exitCode = failed ? 1 : 0;
