// The web address book of Room 12: one function from Request to Response, so it runs on Node and on an edge host alike.
import { DESKS, School } from "./school.js";

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const bad = (error, status = 400) => json({ error }, status);

export function openApp({ meko, ask, packs, klass, version, fresh, picks }) {
  const schools = new Map();
  const schoolOf = (space) => {
    const school = schools.get(space) || new School({ meko, ask, packs, klass, space, fresh, picks });
    schools.delete(space); schools.set(space, school); // the last to be used stands last
    if (schools.size > 200) schools.delete(schools.keys().next().value); // forgotten here, still in Meko
    return school;
  };
  return async function handle(request) {
    const url = new URL(request.url), q = url.searchParams, act = `${request.method} ${url.pathname}`;
    const space = q.get("space") || "main";
    if (!/^[a-z0-9-]{1,40}$/.test(space)) return bad("That room does not exist.");
    let body = {};
    if (request.method === "POST") {
      if (!(request.headers.get("content-type") || "").includes("application/json")) return bad("Send JSON.", 415);
      try { body = await request.json(); } catch { return bad("Send JSON."); }
      if (!body || typeof body !== "object" || ["text", "who", "date", "id"].some((k) => body[k] !== undefined && typeof body[k] !== "string")) return bad("Send words as text.");
    }
    const date = String(body.date || q.get("date") || klass.days[0].date);
    if (!klass.days.some((d) => d.date === date)) return bad("Room 12 has no morning on that date.");
    const text = String(body.text || "").replaceAll("||", "/").trim(), who = String(body.who || q.get("who") || "");
    const needs = (ok, say) => { if (!ok) throw Object.assign(new Error(say), { ask: true }); };
    const written = () => needs(text.length > 2 && text.length <= 600, "Write between 3 and 600 letters.");
    const desk = () => needs(DESKS.includes(who), "Choose the nurse, the teacher or the office.");
    const school = schoolOf(space);
    try {
      switch (act) {
        case "GET /api/room": return json({ room: klass.room, bell: klass.bell, days: klass.days, desks: klass.desks, version });
        case "GET /api/sheet": return json(await school.sheet(date));
        case "GET /api/why": {
          const why = await school.why(date, Number(q.get("line")), /^[\w.-]{1,60}$/.test(q.get("card") || "") ? `${q.get("card")} | ` : "");
          return why ? json(why) : bad("Meko does not show the trace of that line yet. Ask again in a moment.", 404);
        }
        case "GET /api/audit": return json(await school.audit(date));
        case "GET /api/asked": return json(await school.asked(date));
        case "GET /api/desk": desk(); return json(await school.desk(who, date));
        case "POST /api/ask": written(); return json(await school.question(date, text));
        case "POST /api/learn": written(); return json(await school.learn(date, text));
        case "POST /api/tell": desk(); written(); return json(await school.tell(who, text, body.every ? "" : date));
        case "POST /api/answer": {
          desk(); written();
          const done = await school.answer(who, String(body.id || ""), text, date, Boolean(body.every));
          return done ? json(done) : bad("That question was already answered.", 409);
        }
        case "POST /api/back": {
          desk();
          const done = await school.takeBack(who, String(body.id || ""));
          return done ? json(done) : bad("That was already taken back.", 409);
        }
        case "POST /api/again": {
          desk();
          const done = await school.readAgain(who, String(body.id || ""));
          return !done ? bad("That note was already read.", 409) : done.read ? json(done) : bad(`It still cannot be read safely. ${done.lesson ? "Nothing is passed on yet." : "The substitute is told to ring you."}`, 503);
        }
        case "POST /api/review": {
          desk();
          const done = await school.review(who, String(body.id || ""), body.yes === true);
          return done ? json(done) : bad("That lesson was already decided.", 409);
        }
        default: return bad("Not found.", 404);
      }
    } catch (e) {
      if (e.ask) return bad(e.message);
      console.error(act, e.message);
      if (/ 429 /.test(e.message)) return bad("Many people are asking at once. Try again in a minute.", 503);
      return bad("The school's memory did not answer. Try again in a moment.", 502);
    }
  };
}
