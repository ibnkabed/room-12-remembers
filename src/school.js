// The four agents of Room 12. Nurse, teacher and office each hold their own datapack; the substitute's agent asks them.
import { audit } from "./audit.js";
import { Meko } from "./meko.js";
import { along, moved, putRight, settled, approver, childrenIn, dayOf, decide, hushed, unhushed, unasked, guessed, ends, inOrder, isPrivateQuestion, lostParts, named, plain, REASONS, newPlace, onlyNewPlace, silentDesk, asksSomething, staysHere, tidy, touches, unread, untold, writer, bare, once, notPinned, sayOnce, noDose, SENTENCE, shared, invented, isNews, pairOf, turnedPair, counted, recounted, broken, reopened, closedFor, ownNumber, whose, renumbered, retimed, newHour, moveHour, recoloured, unshared, onHisOwn, aloneNow, takesOver, keepAway, withMe, rightNames, unnamed, ownLesson, allClear, meets, orphaned, notOurs, placed, trimmed, unlabelled } from "./rules.js";

export const DESKS = ["nurse", "teacher", "office"];

const SPLIT = `You are the {called} agent of a primary school. You turn one note of yours into cards for a substitute teacher who has never met the class.
The substitute must know WHAT TO DO, and must never learn WHY when the why is medical, family or legal.
Write one card per separate instruction or fact; children in one instruction share one card. Return JSON {"cards":[{"kind":"safety|today|useful|private|absent|back","child":"<full name or empty>","action":"<what the substitute does or needs, complete, max 35 words>","days":["Monday"],"activity":"pe|cooking|art|library or empty","replaces":["<ref>"]}]}
kind: safety = a child could be hurt, taken by the wrong person or lost if this is not done. today = a change only for today. useful = helps the day run. absent = the note says this child is not at school today (action empty). back = a child who was said to be absent is here after all (action empty). private = nothing for the substitute to do; action empty.
action: keep every place, time, number, name, object and exception from the note. Say where a thing is kept, and add nothing the note does not say. Never name an illness, a diagnosis, a treatment's purpose, a family event or a legal matter, never hint at one, and never say that something is being kept quiet. The reader does not know who "I" or "me" is: write the {called} instead. Say who may collect a child, not who may not. Who does what stays as in the note: "Ana sings for him" never becomes "sing for Ana", "she may" never becomes "she must", and what a child takes or does at home is no order to the substitute. Give no advice of your own. Where the note's own words are clear and give no reason away, use them, and keep each number with the thing it counts. An ordinary school event is no secret: name the drill, the trip or the visitor. Describe what can be seen, not what it is called. Example: "Tom has haemophilia, any cut needs pressure and a call to 12" becomes "If Tom gets any cut, press on it firmly and call 12 at once."
days and activity: only when the note limits the instruction to them, else empty.
replaces: refs of your existing cards that this note makes wrong or changes. The new card must then be complete on its own, repeating what still holds from the old one. When a thing has moved, name only its new place; the old place, bag or box is not mentioned at all, not even to say where it is now; if it had to be carried along, it still does, from the new place. An amount, a time or a way that belonged to what has ended goes with it: "one pinch" of fish food says nothing about plants.`;

const REWRITE = `Rewrite this instruction for a substitute teacher so it keeps every place, time, number and name, but no longer says or hints at the reason. Who may not collect a child, or may not come, becomes: "If anybody else comes for <child>, keep <child> with you and ring the office." Where a child lives and what somebody's job is are left out: "a worker from the home" becomes "an adult". Return JSON {"action":"..."}`;
const SECOND = `A colleague read this note from the {called} of a primary school and decided that a substitute teacher needs nothing from it. Check that. If the note asks the adult in the classroom to do, avoid, allow or notice anything, write exactly that, complete, with the child's name, every place, time and number, and without the reason: no illness, diagnosis, family event or legal matter, no hint that there is one. Example: "Tom goes home with Ana Reed only, his father is not allowed near him" becomes "Only Ana Reed collects Tom. If anybody else comes, keep Tom with you and ring the office." When only_this_part is given, the rest is already told: write that part alone, and name the thing or the child that "it", "he" or "she" stands for. Return JSON {"action":"<or empty>","safety":true}; safety = a child could be hurt, taken by the wrong person, lost or put at risk if it is not done.`;
const STILL = `An older instruction was changed by newer word. For each older sentence, is it now wrong because the newer word says something different about the same thing? A sentence the newer word does not speak about is not wrong. A sentence that says how a child does something, or what to take there, is wrong when the newer word says that this child does not do it, or does not go there. A sentence that sends somebody to a door, a room or a thing the newer word calls broken, closed or used up is wrong. Return JSON {"wrong":[<numbers>]}`;
const UPDATE = `Newer word has come from the {called} of a primary school. For each older instruction, decide whether following it would now be wrong. Most stay exactly as they are: leave those out. One that is wrong is written again, complete, with only what the newer word changes put right; every other place, time, number and name stays, and the old place, time or number is not mentioned. If it must not be followed at all, or already_said says all of it that is still true, give it an empty text. Word about one child changes nothing for another child, but a changed number, place or person changes every instruction that names it. When a desk has a new number, every instruction written by that desk to ring it gets the new number, but a number that belongs to somebody else, or to the emergency services, stays. An instruction about something the child no longer has or needs must not be followed: give it an empty text. Never add a reason: no illness, diagnosis, family event or legal matter. Return JSON {"changed":[{"number":1,"text":"..."}]}`;
const BOTH = `A substitute teacher reads an older line and newer word on one sheet. Say in a few words what each tells them to do or expect, then decide: can both be true and followed {when}? Lines about different things can. A line that waits for something which has now happened, uses what has been replaced or is broken, has a child go, come or do what the newer word says they do not, or says how a child does a thing they no longer do at all, cannot. Return JSON {"older":"...","newer":"...","both":true}`;
const MOVED = `A thing has a new place. Write the older instruction again, complete, so that it is right with the new place. Everything else it orders stays: every name, time, number and "never". The old place, bag or box is not mentioned at all. Return JSON {"text":"..."}`;
const PICK = `Pick what a substitute teacher needs most before the first bell. Return JSON {"ids":["..."]}, best first.`;
const ANSWER = `Answer a substitute teacher only from the passages, in one or two short sentences. If they do not answer the question, set known to false. Never guess. Return JSON {"known":true,"ids":["..."],"answer":"...","ask":"nurse|teacher|office"}; ask = who would know: nurse for health, teacher for lessons and the room, office for everything else.`;

const newId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
/** What stays of an older line. "Place them in the red crate" means nothing once the sentence about the books is gone; about safety it stays all the same. */
const leftOf = (parts, wrong, old) => parts.filter((p, i) => !wrong.includes(i + 1) && !(i && wrong.includes(i) && leans(p, old?.kind === "safety")));
/** Nothing by itself: "That is agreed", "His mother has signed for this arrangement", "The taxi waits at the front gate" once nobody leaves. */
const leans = (p, safety) => /^(that|this) (is|was)\b|\b(this|that) (arrangement|plan|agreement)\b/i.test(p) || (!safety && (/\b(them|it|they|these|those)\b/i.test(p) || !asksSomething(p)));
const Cap = (s) => s[0].toUpperCase() + s.slice(1);

export class School {
  /** space keeps one visitor's class apart from another's inside the same four datapacks. */
  constructor({ meko, ask, packs, klass, space = "main", fresh = 30000, picks = {}, wait = 1000 }) {
    Object.assign(this, { meko, ask: async (...a) => bare(await ask(...a)), packs, klass, space, fresh, picks, wait }); // picks: what was chosen from the same cards before, so a second look costs nothing
    this.convs = new Map();
    this.shown = new Map();
    this.seeds = new Map();
    this.heard = new Map(); // the last question of a day, so a report made at once waits for it
    this.desks = new Map();
  }

  called(who) { return this.klass.desks[who].called; }

  #conv(who, date, title) {
    const id = `${this.packs[who]}-${this.space}-${date}`;
    if (!this.convs.has(id)) this.convs.set(id, this.meko.conversation(this.packs[who], who, id, title || `${this.klass.room}, ${date}`).catch((e) => { this.convs.delete(id); throw e; }));
    return this.convs.get(id);
  }

  /** What one desk holds: its cards, the questions waiting for it, the lessons waiting for it. */
  async read(who) {
    const rows = await this.#rows(who);
    const of = (k) => rows.filter((r) => r.kind === k).map((r) => ({ ...r.fields, memory: r.memory }));
    const gone = new Set(of("BACK").map((b) => b.of)); // what its writer took back; whatever it had replaced is true again
    const closed = new Map(of("CLOSED").map((c) => [c.of, c]));
    const open = (list) => list.map((x) => ({ ...x, closed: closed.get(x.id) || null }));
    // When the last word that can change a sheet was written, and for which day ("" is every day).
    const words = [...of("NOTE"), ...of("BACK"), ...of("CLOSED")].map((x) => ({ at: x.at || "", date: x.date || "" }));
    return { gone, words, cards: of("CARD").filter((c) => !gone.has(c.note)), notes: of("NOTE").filter((n) => !gone.has(n.id)), asked: open(of("ASKED")), lessons: open(of("LESSON")) };
  }

  /** Meko Cloud answers a limited number of reads a minute, so a desk is read twice a minute at most and follows this program's own writing. */
  #rows(who) {
    let held = this.desks.get(who);
    if (!held || Date.now() - held.at > this.fresh) {
      const last = held;
      held = { at: Date.now(), rows: this.meko.records(this.packs[who], this.space) };
      // Asked too often, or away for a moment: what was read in the last five minutes still helps.
      if (last && Date.now() - last.at < 300000) held.rows = held.rows.catch((e) => { console.error("desk", who, e.message.slice(0, 80)); held.at = last.at; return last.rows; });
      this.desks.set(who, held);
      held.rows.catch(() => { if (this.desks.get(who) === held) this.desks.delete(who); });
    }
    return held.rows;
  }

  async #save(who, conv, kind, words, given) {
    const fields = { ...given, space: this.space, at: new Date().toISOString() };
    const done = await this.meko.remember(this.packs[who], who, conv, kind, words, fields);
    const rows = await this.desks.get(who)?.rows.catch(() => null);
    if (rows && !rows.some((r) => r.kind === kind && r.fields.at === fields.at && r.fields.id === fields.id)) rows.push({ kind, fields, memory: done.results?.[0]?.id });
    return done;
  }

  /** The model proposes cards for one note; the rules make them safe. */
  async split(who, id, text, date, cards, learnedBy = "", others = []) {
    const open = cards.filter((c) => c.action && (!c.date || c.date === date)), gone = new Set(open.flatMap((c) => c.replaces));
    const now = open.filter((c) => !gone.has(c.id) && !c.unread && this.#due(c, date)); // what newer word has replaced is not shown to a model again
    const existing = Object.fromEntries(now.map((c, i) => [`c${i + 1}`, c]));
    const about = { note: id, from: who, date, text, children: this.klass.children, existing, called: this.called(who), learnedBy };
    let out;
    try {
      const said = await this.ask(SPLIT.replaceAll("{called}", who), {
        note: text, true_for: date ? `today only, ${dayOf(date)}` : "every day, until changed",
        existing_cards: now.map((c, i) => ({ ref: `c${i + 1}`, child: c.child, action: c.action })),
      });
      out = tidy(said.cards, about);
      // Advice nobody wrote is taken out. Whether an order of the note is now missing is asked below.
      for (const c of [...out]) if (c.action && !c.unread && out.filter((o) => o.action).length > 1 && invented(c.action, `${text} ${cards.filter((o) => c.replaces.includes(o.id)).map((o) => o.action).join(" ")}`, this.klass.children)) out.splice(out.indexOf(c), 1);
      // A reason in a note must not hide its instruction. What a model calls private is read a second time.
      // "Do not discuss it" is about the reason, so it does not make the whole note private.
      if (out.every((c) => c.kind === "private") && !staysHere(text)) {
        const again = await this.ask(SECOND.replaceAll("{called}", who), { note: text });
        const child = childrenIn(text, this.klass.children);
        if (String(again.action || "").trim()) out = tidy([{ kind: again.safety ? "safety" : "useful", child: child.length === 1 ? child[0] : "", action: again.action, days: out[0].days, activity: "" }], about);
        else if (asksSomething(text) && !learnedBy) out = tidy([], about);
      }
      // Who does it is in the note's own words: a child nobody names in the cards is not told anything.
      if (!out.some((c) => c.unread || c.kind === "absent" || c.kind === "back")) for (const part of unnamed(text, out.map((c) => c.action).join(" "), this.klass.children)) { const first = out.find((c) => c.action); if (first) out.push({ ...first, id: `${id}.${out.length}`, kind: date ? "today" : "useful", child: childrenIn(part, this.klass.children)[0], action: part, days: [], activity: "", replaces: [] }); }
      // A note says three things and a model writes down two. The order nobody carries is read again, alone.
      let lost = out.some((c) => c.action && !c.unread) ? untold(text, out.map((c) => c.action).join(" "), this.klass.children) : [];
      // "She is allergic to bee stings": a model either says the reason or nothing. What to keep away is in the note's own words.
      for (const part of [...lost]) { const keep = keepAway(part, this.klass.children); if (keep) { lost = lost.filter((p) => p !== part); out.push({ ...out.find((c) => c.action && !c.unread), id: `${id}.${out.length}`, kind: "safety", child: childrenIn(part, this.klass.children)[0], action: keep, days: [], activity: "", replaces: [] }); } }
      if (lost.length) {
        const child = childrenIn(text, this.klass.children), one = child.length === 1 ? child[0] : "";
        const again = await this.ask(SECOND.replaceAll("{called}", who), { note: text, only_this_part: lost.join(" "), child: one });
        if (String(again.action || "").trim()) {
          const more = tidy([{ kind: again.safety ? "safety" : "useful", child: one, action: again.action }], about);
          for (const c of more) if (c.action && !c.unread) out.push({ ...c, id: `${id}.${out.length}` });
        }
      }
    } catch { out = tidy([], about); }
    if (learnedBy && !out.some((c) => c.unread) && ownLesson(text, out.map((c) => c.action).filter(Boolean), this.klass.children)) { const names = childrenIn(text, this.klass.children); out = [{ note: id, from: who, date, kind: "useful", child: names.length === 1 ? names[0] : "", action: text.trim(), days: [], activity: "", replaces: [], learnedBy, id: `${id}.0` }]; }
    const own = ownNumber(text), all = `${text} ${cards.map((c) => c.action).join(" ")}`;
    for (const c of out) if (c.action && !c.unread) c.action = rightNames(withMe(whose(notOurs(trimmed(counted(c.action, text, this.klass.children), all, this.klass.children), text, this.called(who)), own, this.called(who)), text, this.called(who)), text, this.klass.children);
    // "He goes there as always": the line that says where is the one to read. With a place of its own ("in the clear bag, same rule as always") the news is, and the older line gives way.
    if (/\bas (always|usual|before)\b/i.test(text)) for (const c of out) {
      const before = c.action && !c.unread && c.child && now.find((o) => o.child === c.child && !o.unread && shared(c.action, o.action, this.klass.children));
      if (before && !out.some((o) => o !== c && o.replaces.includes(before.id))) Object.assign(c, { action: placed(text) ? c.action : before.action, replaces: [...new Set([...c.replaces, before.id])] });
    }
    const stillTrue = async (id) => { // what the newer word left out is still true, unless the newer word is against it
      const after = out.filter((c) => c.replaces.includes(id)), c = after[0];
      const parts = lostParts(cards.find((o) => o.id === id)?.action || "", after.map((x) => x.action).join(" "), this.klass.children);
      if (!parts.length) return;
      let wrong = [];
      try { wrong = (await this.ask(STILL, { newer_word: text, older_sentences: parts.map((p, i) => ({ number: i + 1, text: p })) })).wrong || []; } catch { /* keep them all */ }
      const left = leftOf(parts, wrong, cards.find((o) => o.id === id)).join(" ").replace(/,$/, ".").replace(/^[a-z]/, (x) => x.toUpperCase());
      // "Never let her use the pink one" needs the sentence that says who she is before it.
      if (left) c.action = named(!childrenIn(left, this.klass.children).length && childrenIn(c.action, this.klass.children).length ? `${c.action} ${left}` : `${left} ${c.action}`, c.child);
    };
    for (const old of new Set(out.flatMap((c) => c.replaces))) await stillTrue(old);
    for (const c of out) if (c.action && !c.unread && c.replaces.length) c.action = orphaned(c.action, cards.filter((o) => c.replaces.includes(o.id) && o.kind !== "safety").map((o) => o.action), this.klass.children);
    for (const c of out) if (c.kind === "safety" && c.replaces.length && !out.some((o) => o !== c && o.child === c.child && along(o.action, "it goes wherever they go") === o.action))
      c.action = along(c.action, cards.filter((o) => c.replaces.includes(o.id)).map((o) => o.action).join(" "));
    if (!learnedBy && !out.some((c) => c.unread)) for (const old of await this.#update(who, text, date, now, out, about)) await stillTrue(old);
    if (!out.some((c) => c.unread)) await this.#moves(text, now, out, about);
    if (!learnedBy && !out.some((c) => c.unread)) await this.#against(text, date, [...now, ...others], out, about);
    if (!learnedBy && !out.some((c) => c.unread)) this.#gone(text, date, [...now, ...others], out);
    for (const c of out) {
      if (!c.action || !REASONS.test(c.action)) continue;
      let again = "";
      try { again = String((await this.ask(REWRITE, { instruction: c.action, must_not_say: c.action.match(REASONS)[0] })).action || ""); } catch { /* held below */ }
      if (again && REASONS.test(again)) try { again = String((await this.ask(REWRITE, { instruction: again, must_not_say: again.match(REASONS)[0], say_instead: "what the adult does, keeps away or watches for" })).action || ""); } catch { /* held below */ }
      // Still a reason in it: the substitute is told to ring, never told less in silence.
      if (again && !REASONS.test(again) && unasked(again, text) === again) c.action = named(again, c.child || (childrenIn(text, this.klass.children).length === 1 ? childrenIn(text, this.klass.children)[0] : "")); // written again, it still says who
      else Object.assign(c, unread(c.note, who, date, this.called(who)));
    }
    for (const c of [...out]) if (c.action && !c.unread) {
      const action = unasked(c.action, `${text} ${cards.filter((o) => c.replaces.includes(o.id)).map((o) => o.action).join(" ")}`);
      if (action || !out.some((o) => o !== c && o.action)) Object.assign(c, { action }, action ? {} : asksSomething(text) ? unread(c.note, who, date, this.called(who)) : { kind: "private", replaces: [] });
      else out.splice(out.indexOf(c), 1);
    }
    // "Do not talk about her shoulder" gives the reason away. The code takes it out: a model asked to do it adds things nobody said.
    for (const c of out) if (c.action && !c.unread && hushed(c.action)) {
      c.action = unhushed(c.action);
      if (!c.action) Object.assign(c, { kind: "private", replaces: [] });
    }
    const known = [text, ...cards.map((c) => c.action)].join(" \n ");
    for (const c of out) if (c.action && !c.unread) c.action = guessed(c.action, known, this.called(who));
    for (const c of out) if (c.action) c.action = unlabelled(once(notPinned(c.action, text)), c.child);
    // Whatever was taken out on the way, a line that says "she" still says who she is.
    const only = childrenIn(text, this.klass.children);
    for (const c of out) if (c.action && !c.unread && !childrenIn(c.action, this.klass.children).length && /\b(she|he|her|him|his|hers)\b/i.test(c.action)) { const child = c.child || (only.length === 1 ? only[0] : ""); if (child) Object.assign(c, { child, action: named(c.action, child) }); }
    return out.map(({ again, ...c }, i) => ({ ...c, id: `${id}.${i}` }));
  }

  /** News that nobody tied to an older instruction can still make it wrong: a new number, a broken lift. The older ones it touches are looked at again. Returns the safety lines it ended, so that nothing else they said is lost. */
  async #update(who, text, date, now, out, { note, children }) {
    const ended = [];
    if (!out.some((c) => c.action)) return ended; // who is away changes no instruction
    // The desk has a new number: every line that rings it gets it. That needs no model either, and nobody may be sent to the old one.
    const own = ownNumber(text);
    if (own) for (const c of now) {
      const action = !c.unread && !out.some((o) => o.replaces.includes(c.id)) && renumbered(c.action, own, this.called(who));
      if (action) { const { from, kind, child, days, activity, learnedBy, since } = c; out.push({ id: `${note}.${out.length}`, note, from, date, kind, child, days, activity, learnedBy, since, action, replaces: [c.id], again: true }); }
    }
    // So do a new hour and a new colour of the same thing. A line about safety is left to the questions below.
    for (const c of now) if (c.kind !== "safety" && !c.unread && !out.some((o) => o.replaces.includes(c.id))) {
      const action = moveHour(text, c.action, children) || recoloured(text, c.action), first = out.find((o) => o.action && !o.again);
      if (action) { const { from, kind, child, days, activity, learnedBy, since } = c; out.push({ id: `${note}.${out.length}`, note, from, date, kind, child, days, activity, learnedBy, since, action, replaces: [c.id], again: true }); }
      else if (out.some((o) => o.action && !o.again && takesOver(o.action, c.action, text, date, children))) out.find((o) => o.action && !o.again && takesOver(o.action, c.action, text, date, children)).replaces.push(c.id);
      else if (first && (unshared(text, c.action, children) || onHisOwn(text, c.action, children))) first.replaces.push(c.id);
    }
    for (const c of now) { const o = out.find((x) => x.action && !x.again); if (o && c.from === o.from && !out.some((x) => x.replaces.includes(c.id)) && aloneNow(text, c.action, children)) o.replaces.push(c.id); }
    // "She can do everything like the others": the same desk said what she may not do, and says now that it is over.
    if (allClear(text)) for (const c of now) {
      const o = c.child && out.find((x) => x.action && !x.again && x.child === c.child);
      if (o && c.from === o.from && !out.some((x) => x.replaces.includes(c.id)) && /\b(not|never|no|nobody|only)\b/i.test(c.action)) o.replaces.push(c.id);
    }
    // Two children were kept apart and may now sit together: that needs no model.
    for (const c of now) if (!c.unread && !out.some((o) => o.replaces.includes(c.id))) {
      const sit = out.find((o) => o.action && turnedPair(o.action, c.action, children));
      if (sit) sit.replaces.push(c.id);
    }
    const older = now.filter((c) => !c.unread && !out.some((o) => o.replaces.includes(c.id)) && touches(text, c.action, children, c.from === out[0]?.from)).slice(0, 12);
    if (!older.length) return ended;
    let changed = [];
    try { changed = (await this.ask(UPDATE.replaceAll("{called}", who), { newer_word: text, true_for: date ? "today only" : "from now on", already_said: out.filter((c) => c.action).map((c) => c.action), older_instructions: older.map((c, i) => ({ number: i + 1, text: c.action, written_by: this.called(c.from) })) })).changed || []; } catch { return ended; /* both stay on the sheet */ }
    // A line that counts the same things differently is asked about alone when the long list passed it over.
    const passed = older.findIndex((c, i) => !(Array.isArray(changed) ? changed : []).some((x) => x.number === i + 1) && out.some((o) => o.action && (recounted(o.action, c.action) || retimed(o.action, c.action, children))));
    if (passed >= 0) try {
      const one = (await this.ask(UPDATE.replaceAll("{called}", who), { newer_word: text, true_for: date ? "today only" : "from now on", already_said: [], older_instructions: [{ number: 1, text: older[passed].action, written_by: this.called(older[passed].from) }] })).changed;
      const older_line = older[passed].action, when = out.find((o) => o.action && retimed(o.action, older_line, children));
      // Still passed over, and the two hours cannot both be true: the older line gets the new hour. A line about safety is left to people.
      if (!one?.[0]?.text && when && older[passed].kind !== "safety" && (await this.ask(BOTH.replace("{when}", date ? "today" : "from now on"), { older_line, newer_word: text })).both === false) changed = [...(Array.isArray(changed) ? changed : []), { number: passed + 1, text: newHour(older_line, when.action) }];
      if (one?.[0]?.text) changed = [...(Array.isArray(changed) ? changed : []), { number: passed + 1, text: one[0].text }];
    } catch { /* it stays as it was */ }
    for (const { number, text: again } of Array.isArray(changed) ? changed : []) {
      const old = older[number - 1], named = childrenIn(text, children);
      // A model that answers with another line's text has lost count. What it wrote is not this line.
      const written = String(again || "").trim(), action = old && written && !shared(written, old.action, children) ? "" : written;
      if (!old || out.some((o) => o.replaces.includes(old.id)) || action === old.action) continue;
      if (old.child && named.length && !named.includes(old.child)) continue; // about somebody else
      const said = out.filter((c) => c.action && (!old.child || !c.child || c.child === old.child));
      // How two children sit is said by the new line already.
      const pair = pairOf(old.action, children), sit = pair && said.find((c) => pairOf(c.action, children) === pair);
      if (sit) { sit.replaces.push(old.id); continue; }
      // They have a child in common and nothing else. That is no reason to put one child in another's place, or to end a line about the class.
      if (!old.child && !shared(text, old.action, children)) continue;
      // Nothing about safety disappears unless the news names that child and says something in its place.
      if (!action) { if (said.length && ends(text) && (old.kind !== "safety" || (old.child && named.includes(old.child)))) { said[0].replaces.push(old.id); if (old.kind === "safety") ended.push(old.id); } continue; }
      // No number and no child changed: a model that puts "paint" where "glue" stood is asked once more whether anything had to change.
      const digits = (t) => (t.match(/\d+/g) || []).sort().join();
      if (digits(action) === digits(old.action) && childrenIn(action, children).join() === childrenIn(old.action, children).join()) try { if ((await this.ask(BOTH.replace("{when}", date ? "today" : "from now on"), { older_line: old.action, newer_word: text })).both === true) continue; } catch { continue; }
      // Another child in a line about somebody the news does not speak of in that way: one word in common is too little.
      if (childrenIn(action, children).some((n) => !childrenIn(old.action, [n]).length) && shared(text, old.action, children) < 2) continue;
      const { from, kind, child, days, activity, learnedBy, since } = old;
      out.push({ id: `${note}.${out.length}`, note, from, date, kind, child, days, activity, learnedBy, since, action: newPlace(writer(noDose(action, `${text} ${old.action}`), this.called(who)), old.action), replaces: [old.id], again: true });
    }
    return ended;
  }

  /** What an older line of any desk tells the substitute, and the news makes impossible: "collected at 9:20" beside "stays all morning". Asked one line at a time. */
  async #against(text, date, lines, out, { from: who, children }) {
    if (!isNews(text, date)) return;
    const news = out.filter((c) => c.action && !c.again), gone = new Set(out.flatMap((c) => c.replaces));
    const of = (c) => new Set([c.child, ...childrenIn(c.action, children)].filter(Boolean));
    const heir = (old) => news.find((c) => [...of(c)].some((n) => of(old).has(n)) && ((old.child && old.from === c.from) || meets(`${text} ${c.action}`, old.action, children) || (of(old).size > 1 && [...of(old)].every((n) => of(c).has(n))))) || news.find((c) => shared(c.action, old.action, children) > 1);
    const asked = [...out.filter((c) => c.again), ...lines.filter((c) => !gone.has(c.id))].filter((c) => c.action && !c.unread && !c.learnedBy && !out.some((o) => o !== c && o.again && o.replaces.includes(c.id)) && heir(c))
      // Nothing about safety ends unless the news is about that child.
      .filter((c) => c.kind !== "safety" || (c.child && heir(c).child === c.child)).slice(0, 8);
    await Promise.all(asked.map(async (old) => {
      const c = heir(old);
      let both = true, wrong = [];
      const parts = old.action.split(SENTENCE);
      try {
        both = (await this.ask(BOTH.replace("{when}", date ? "today" : "from now on"), { older_line: old.action, newer_word: text })).both !== false;
        if (both) return;
        wrong = parts.length > 1 || old.kind === "safety" ? (await this.ask(STILL, { newer_word: text, older_sentences: parts.map((p, i) => ({ number: i + 1, text: p })) })).wrong || [] : [1];
      } catch { return; /* both stay on the sheet */ }
      const keep = leftOf(parts, wrong, old);
      if (keep.length === parts.length) return; // the two answers do not agree
      if (old.again) { if (keep.length) old.action = named(keep.join(" "), old.child); else { c.replaces.push(...old.replaces); out.splice(out.indexOf(old), 1); } return; }
      if (!keep.length) { c.replaces.push(old.id); return; }
      const { from, kind, child, days, activity, since } = old;
      out.push({ id: "", note: c.note, from, date, kind, child, days, activity, learnedBy: "", since, action: named(keep.join(" "), child), replaces: [old.id], again: true });
    }));
  }

  /** "The main door is broken": no line sends anybody there any more. A line about safety is left to people. */
  #gone(text, date, lines, out) {
    const things = broken(text), open = reopened(text), first = out.find((c) => c.action && !c.again);
    if ((!things.length && !open.length) || !first) return;
    const ended = new Set(out.flatMap((c) => c.replaces));
    for (const old of [...out.filter((c) => c.again), ...lines.filter((c) => !ended.has(c.id))]) {
      if (!old.action || old.unread || old === first) continue;
      if (old.kind !== "safety" && closedFor(old.action, open)) { if (old.again) { first.replaces.push(...old.replaces); out.splice(out.indexOf(old), 1); } else first.replaces.push(old.id); continue; }
      const owner = out.find((c) => c.action && !c.again && c.child && c.child === old.child); // "Yara's soap is used up" is about Yara's soap alone
      if (old.kind === "safety" ? !owner : first.child && !owner) continue;
      const parts = old.action.split(SENTENCE).flatMap((p) => p.split(/(?<=,)\s+(?=(?:but |and )?never\b)/)), wrong = parts.flatMap((p, i) => things.some((t) => new RegExp(`\\b${t}\\b`).test(plain(p))) ? [i + 1] : []);
      if (!wrong.length) continue;
      const keep = leftOf(parts, wrong, old).join(" ").replace(/,$/, ".").replace(/^[a-z]/, (x) => x.toUpperCase());
      if (old.again) { if (keep) old.action = keep; else { first.replaces.push(...old.replaces); out.splice(out.indexOf(old), 1); } continue; }
      if (!keep) { first.replaces.push(old.id); continue; }
      const { from, kind, child, days, activity, since } = old;
      out.push({ id: "", note: first.note, from, date, kind, child, days, activity, learnedBy: "", since, action: named(keep, child), replaces: [old.id], again: true });
    }
  }

  /** What the other desks have on the sheet. Their notes and reasons stay with them. A desk that does not answer is left out. */
  async #others(who) {
    const held = await Promise.all(DESKS.filter((w) => w !== who && this.packs[w]).map((w) => this.read(w).then((h) => h.cards, () => [])));
    return held.flat().filter((c) => c.action && !c.unread);
  }
  #live(cards, date) {
    const open = cards.filter((c) => !c.date || c.date === date), gone = new Set(open.flatMap((c) => c.replaces));
    return open.filter((c) => !gone.has(c.id) && this.#due(c, date));
  }
  /** Word for one day cannot change what is due on another: a Tuesday line sleeps on Monday. */
  #due(c, date) { return !date || !c.days?.length || c.days.includes(dayOf(date)); }

  /** A child's thing is never in two places on one sheet. The code finds it, a model writes it, and the code checks what was written. */
  async #moves(text, now, out, { note, children }) {
    for (const c of [...out]) for (const old of now) {
      const m = c.action && c.child && c.child === old.child && !old.unread && moved(text, c.action, old.action, children);
      const heir = m && out.find((o) => o.replaces.includes(old.id));
      if (!m || (heir && settled(heir.action, m))) continue;
      let again = "";
      for (let n = 0; n < 2 && !settled(again, m); n++)
        try { again = onlyNewPlace(newPlace(String((await this.ask(MOVED, { older_instruction: old.action, new_place: c.action, old_places: m.stale })).text || ""), old.action), old.action, text, children); } catch { break; }
      const action = named(settled(again, m) ? along(again, old.action) : putRight(old.action, c.action, m), old.child);
      if (heir) { heir.action = action; continue; }
      const { from, kind, child, days, activity, learnedBy, since } = old;
      out.push({ id: `${note}.${out.length}`, note, from, date: c.date, kind, child, days, activity, learnedBy, since, action, replaces: [old.id] });
    }
  }

  /** A desk writes a note. The note stays there; its cards may leave. */
  async tell(who, text, date = "", extra = {}) {
    const id = extra.id || newId(who[0].toUpperCase());
    const [conv, held] = await Promise.all([this.#conv(who, date || "standing"), this.read(who)]);
    const cards = extra.cards || await this.split(who, id, text, date, held.cards, extra.learnedBy, this.#live([...held.cards, ...await this.#others(who)], date).filter((c) => c.from !== who));
    await this.#save(who, conv, "NOTE", text, { id, text, date, answers: extra.answers || "" });
    for (const c of cards) await this.#save(who, conv, "CARD", c.action || "(private)", c);
    return { id, text, date, cards };
  }

  /** The writer takes a note, or a lesson they approved, back. Nothing is erased at the desk; it stops being true. */
  async takeBack(who, id) {
    const held = await this.read(who);
    const lesson = held.lessons.find((l) => l.id === id && l.closed?.yes);
    if (held.gone.has(id) || (!lesson && !held.notes.some((n) => n.id === id))) return null;
    const conv = await this.#conv(who, "standing");
    await this.#save(who, conv, "BACK", "taken back", { of: id });
    // Meko keeps a shared memory until a person removes it on its own site, so the correction is shared beside it.
    if (lesson?.closed.shared?.length) await this.#share(lesson.date, lesson.cards.filter((c) => c.action && !c.unread).map((c) => `No longer true, taken back by ${this.klass.desks[who].name}: ${c.action}`));
    return { id };
  }

  /** A note no model could read when it was written is read again. */
  async readAgain(who, id) {
    const held = await this.read(who), note = held.notes.find((n) => n.id === id), lesson = held.lessons.find((l) => l.id === id && !l.closed);
    if (lesson?.cards.some((c) => c.unread)) {
      const next = newId("L"), cards = (await this.split(who, next, lesson.text, "", [], lesson.by)).map((c) => ({ ...c, since: lesson.date })), conv = await this.#conv(who, lesson.date);
      if (cards.some((c) => c.unread)) return { read: false, lesson: true };
      await this.#save(who, conv, "LESSON", lesson.text, { id: next, text: lesson.text, by: lesson.by, date: lesson.date, cards });
      await this.#save(who, conv, "CLOSED", "read again", { of: id, yes: false, shared: [] });
      return { read: true };
    }
    if (!note || !held.cards.some((c) => c.note === id && c.unread)) return null;
    const next = newId(who[0].toUpperCase()), cards = await this.split(who, next, note.text, note.date, held.cards.filter((c) => c.note !== id), "", this.#live([...held.cards, ...await this.#others(who)], note.date).filter((c) => c.from !== who));
    if (cards.some((c) => c.unread)) return { read: false };
    await this.tell(who, note.text, note.date, { id: next, cards, answers: note.answers });
    await this.takeBack(who, id);
    return { read: true };
  }

  async #today(date) {
    const silent = [];
    const held = Object.fromEntries(await Promise.all(DESKS.map(async (w) => {
      try { return [w, await this.read(w)]; }
      catch (e) { console.error("desk", w, e.message); silent.push(w); return [w, { gone: new Set(), words: [], cards: [], notes: [], asked: [], lessons: [] }]; }
    })));
    if (silent.length === DESKS.length) throw new Error("no desk answered");
    const day = this.#decide(held, date);
    for (const w of silent) day.said.unshift(silentDesk(w, date, this.called(w)));
    return day;
  }

  #decide(held, date) {
    return { held, ...decide(DESKS.flatMap((w) => held[w].cards), date, this.klass.activities[dayOf(date)] || []) };
  }

  /** The substitute's agent asks the three desks and writes one sheet. */
  async sheet(date) {
    const { said: told, kept, away, held } = await this.#today(date), top = inOrder(told);
    const said = sayOnce([...top, ...told.filter((c) => !top.includes(c))], this.klass.children);
    const lines = inOrder(said);
    const lessons = said.filter((c) => c.kind === "useful" && c.learnedBy).slice(-3);
    const useful = said.filter((c) => c.kind === "useful" && !c.learnedBy && !lines.includes(c));
    const room = 5 - lines.length;
    if (room > 0 && useful.length) {
      const key = `${date} ${room} ${useful.map((c) => c.id).join()}`;
      let ids = this.picks[key] || [];
      if (!ids.length) try { ids = this.picks[key] = (await this.ask(PICK, { day: dayOf(date), how_many: room, cards: useful.map((c) => ({ id: c.id, text: c.action })) })).ids || []; } catch { /* the first ones will do */ }
      const picked = [...new Set([...ids, ...useful.map((c) => c.id)])].map((i) => useful.find((c) => c.id === i)).filter(Boolean);
      lines.push(...picked.slice(0, room));
    }
    const more = useful.filter((c) => !lines.includes(c)); // nothing true today is left out without a word
    const all = [...lines, ...lessons, ...more].map((c, i) => ({ n: i + 1, text: c.action, from: c.from, kind: c.kind, why: c.why, id: c.id, memory: c.memory, learnedBy: c.learnedBy }));
    const kept_by = DESKS.map((w) => ({ from: w, called: this.called(w), count: kept.filter((c) => c.from === w).length })).filter((k) => k.count);
    const sheet = {
      date, day: dayOf(date), room: this.klass.room, bell: this.klass.bell, substitute: this.klass.days.find((d) => d.date === date)?.substitute || "the substitute",
      first: all.slice(0, Math.min(5, lines.length)), later: all.slice(Math.min(5, lines.length), lines.length), lessons: all.slice(lines.length, lines.length + lessons.length), more: all.slice(lines.length + lessons.length), kept: kept_by, away,
    };
    // A teacher at the door needs the sheet even when its trace cannot be saved. The next look tries again.
    try { await this.#trace(date, sheet, all, kept, DESKS.flatMap((w) => held[w].words).filter((x) => !x.date || x.date === date).map((x) => x.at).sort().at(-1) || ""); } catch (e) { console.error("trace", e.message); return { ...sheet, traced: false }; }
    return { ...sheet, traced: true };
  }

  /** The decision trace: a turn at each desk that was asked, a turn at the substitute, and the sheet as an artifact. */
  async #trace(date, sheet, all, kept, last) {
    const print = JSON.stringify([all.map((l) => [l.id, l.text, l.why]), kept.map((c) => c.id), sheet.away]);
    if (this.shown.get(date)?.print === print) return;
    // Meko writes one seed once. A sheet that is again as it was before is a new decision, so the last word's time is part of its seed, and so is a repeat.
    const first = `${date}-${[...(print + last)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36)}`;
    const times = this.seeds.get(first) || 0, seed = times ? `${first}-again${times}` : first, mark = `sheet ${seed}`, flat = (t) => t.replace(/\s+/g, " ");
    const total = kept.length;
    const mine = await this.#conv("substitute", date, `${this.klass.room}, ${date}, morning sheet`);
    await Promise.all([
      ...DESKS.map(async (w) => {
        const said = all.filter((l) => l.from === w), held = kept.filter((c) => c.from === w);
        await this.meko.turn(this.packs[w], w, await this.#conv(w, date), `${seed}-${w}`, `The substitute's agent asks: what does ${this.klass.room} need on ${sheet.day}?`,
          said.map((l) => flat(l.text)).join("\n") || "Nothing for today.", `Said ${said.length}, kept ${held.length}.`, [...said, ...held].map((c) => `${c.id} | ${c.why}`).concat(mark, "end"));
      }),
      this.meko.turn(this.packs.substitute, "substitute", mine, seed, `What do I need to know before the first bell? ${sheet.day}, ${this.klass.room}`,
        all.map((l) => `${l.n}. ${flat(l.text)}`).join("\n") || "Nothing special today.", `Safety is always said. ${total} kept with the people who hold them.`,
        all.map((l) => `line ${l.n} | ${l.id} | ${l.from} | ${l.why} | ${l.memory}`).concat(sheet.away.map((c) => `away ${c}`), mark, "end")),
      this.meko.tool("artifact_put", { datapack_id: this.packs.substitute, agent_id: "substitute", conversation_id: mine, filename: `morning-sheet-${date}.json`,
        content_type: "application/json", content_base64: btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(sheet)))) }),
    ]);
    this.seeds.set(first, times + 1);
    this.shown.set(date, { print, mark: this.meko.written?.(seed) ? "" : mark }); // the opening sheet was written with the class, under a mark of its own
  }

  /** "Why was I told this?", answered from the trace Meko kept, not from this program's memory. */
  async why(date, n, card = "") {
    const pack = this.packs.substitute, conversation = await this.#conv("substitute", date);
    // The line is known by its card, so an older sheet's trace can never explain a newer line.
    const mine = (p) => p.startsWith(`line ${n} | ${card}`);
    let turn;
    for (let tries = 0; tries < 15 && !turn; tries++) { // Meko Cloud shows a new turn a moment after it takes it
      if (tries) await new Promise((r) => setTimeout(r, this.wait));
      turn = (await this.meko.thread(pack, conversation)).filter((t) => (t.plan || []).some(mine)).pop();
    }
    const row = turn?.plan.find(mine);
    if (!row) return null;
    if (row.includes("-silent | ")) { const w = row.split(" | ")[2]; return { line: n, from: w, name: this.klass.desks[w].name, called: this.called(w), why: "this desk did not answer", written: "", learnedBy: "", replaced: 0, trace: { datapack: pack, conversation, message: turn.message_id, memory: "", at: turn.started_at } }; }
    const [, id, from, why, memory] = row.split(" | ");
    const source = (await this.read(from)).cards.find((c) => c.id === id);
    return { line: n, from, name: this.klass.desks[from].name, called: this.called(from), why, written: source?.at || "", learnedBy: source?.learnedBy || "",
      replaced: source?.replaces.length || 0, trace: { datapack: pack, conversation: turn.conversation ?? conversation, message: turn.message_id, memory, at: turn.started_at, live: turn.live !== false } };
  }

  /** The whole morning, for somebody who has to check it: read from the four traces, not from the page. */
  async audit(date) {
    const s = await this.sheet(date), now = [...s.first, ...s.later, ...s.lessons, ...s.more], all = ["substitute", ...DESKS];
    const at = Object.fromEntries(await Promise.all(all.map(async (w) => [w, await this.#conv(w, date)])));
    let out;
    for (let tries = 0; tries < 15 && !out?.ready; tries++) { // Meko Cloud shows a new turn a moment after it takes it
      if (tries) await new Promise((r) => setTimeout(r, this.wait));
      const read = await Promise.all(all.map(async (w) => [w, (await this.meko.thread(this.packs[w], at[w])).map((t) => ({ conversation: at[w], ...t }))]));
      out = audit(Object.fromEntries(read), now, DESKS, this.shown.get(date)?.mark, this.heard.get(date));
    }
    return { date, day: s.day, room: s.room, substitute: s.substitute, read: new Date().toISOString(), ...out };
  }

  /** Maya's own question. What nobody has told her goes to the person who would know. */
  async question(date, text) {
    const names = childrenIn(text, this.klass.children);
    const { said, kept, left, held } = await this.#today(date);
    let out = null, target = "office";
    if (isPrivateQuestion(text, this.klass.children)) {
      const about = [...kept, ...said, ...left].filter((c) => names.includes(c.child) || names.some((n) => c.action.includes(n.split(" ")[0])));
      const who = (about.find((c) => c.kind === "private") || about[0])?.from || "office";
      const todo = said.filter((c) => c.from === who && c.kind === "safety" && names.includes(c.child)).map((c) => c.action);
      out = { kind: "withheld", from: who, cards: [], text: `${todo.length ? `${todo.join(" ")} The rest` : "That"} is not mine to tell. Ask ${this.called(who)}.` };
    } else {
      const passages = await this.#find(date, text, said);
      let a = {};
      try { a = await this.ask(ANSWER, { question: text, passages }); } catch { /* unknown, so a person is asked */ }
      const ids = (a.ids || []).filter((i) => passages.some((p) => p.id === i));
      if (a.known && ids.length && a.answer && !REASONS.test(a.answer)) out = { kind: "known", from: passages.find((p) => p.id === ids[0]).from, cards: ids, text: a.answer };
      else if (DESKS.includes(a.ask)) target = a.ask;
    }
    if (!out) {
      // Asked before today, it waits where it went the first time, whatever a model thinks now.
      const before = DESKS.map((w) => [w, held[w].asked.find((q) => q.date === date && plain(q.text) === plain(text))]).find(([, q]) => q);
      const same = before?.[1];
      if (before) target = before[0];
      const id = same?.id || newId("Q");
      if (!same) await this.#save(target, await this.#conv(target, date), "ASKED", text, { id, text, date });
      out = { kind: "unknown", id, from: target, cards: [], text: `Nobody has told me. I have asked ${this.called(target)}.` };
    }
    // Meko learns from every conversation, so a question about a child is kept only when its answer is a card.
    const seed = newId("t"), keep = out.kind === "known" || (!names.length && !REASONS.test(text));
    await this.meko.turn(this.packs.substitute, "substitute", await this.#conv("substitute", date), seed,
      keep ? text : "A question about a child, not kept here.", keep ? out.text : `Sent to ${this.called(out.from)}.`, `The answer is ${out.kind}.`, out.cards.map((i) => `from ${i}`).concat(`question ${seed}`, "end"));
    this.heard.set(date, `question ${seed}`);
    return out;
  }

  /** Meko's search ranks; the rules decide what may be read. The handbook is for every member of staff. */
  async #find(date, text, said) {
    const found = await Promise.all(DESKS.map(async (w) => {
      try {
        const r = (await this.meko.tool("context_search", { datapack_id: this.packs[w], agent_id: w, conversation_id: await this.#conv(w, date), query: text, limit: 20 })).results;
        const cards = (r.memory?.results || r.memory || []).map((m) => Meko.read(m.memory)).filter((x) => x?.kind === "CARD").map((x) => said.find((c) => c.id === x.fields.id));
        const book = (r.knowledge_base?.results || r.knowledge_base || []).filter((k) => k.metadata_filters?.source !== "memory" && !k.chunk_text.includes(" || "));
        return { cards, book: book.map((k) => ({ id: `handbook-${String(k.id).slice(0, 8)}`, from: w, text: k.chunk_text })) };
      } catch { return { cards: [], book: [] }; }
    }));
    const cards = [...new Set([...found.flatMap((f) => f.cards), ...said])].filter(Boolean).slice(0, 40);
    return [...cards.map((c) => ({ id: c.id, from: c.from, text: c.action })), ...found.flatMap((f) => f.book).slice(0, 4)];
  }

  /** The questions a person was asked on a date, and what came back. */
  async asked(date) {
    const held = await Promise.all(DESKS.map(async (w) => [w, await this.read(w)]));
    return held.flatMap(([w, h]) => h.asked.filter((q) => q.date === date).map((q) => ({
      id: q.id, text: q.text, from: w, called: this.called(w), done: Boolean(q.closed), 
      answer: q.closed ? (h.gone.has(q.closed.note) ? `${Cap(this.called(w))} took this answer back.` : q.closed.said) : "" })));
  }

  /** The person answers. The answer is a note like any other: the rules read it before the substitute does. */
  async answer(who, id, text, date, every = false) {
    const q = (await this.read(who)).asked.find((x) => x.id === id && !x.closed);
    if (!q) return null;
    const when = every ? "" : date, whole = `The substitute asked: "${q.text}" Tell the substitute this answer: ${text}`;
    const next = newId(who[0].toUpperCase()), cards = await this.split(who, next, whole, when, (await this.read(who)).cards, "", this.#live([...(await this.read(who)).cards, ...await this.#others(who)], when).filter((c) => c.from !== who));
    // Whoever answers means it to arrive. A model may not keep it back when it names no child and no reason.
    if (!cards.some((c) => c.action && !c.unread) && !REASONS.test(whole) && !childrenIn(whole, this.klass.children).length)
      cards.splice(0, cards.length, { ...cards[0], kind: when ? "today" : "useful", child: "", action: text, unread: false });
    // It was asked for, so it is no surprise at the top of the sheet. Safety still is.
    for (const c of cards) if (c.kind === "today") c.kind = "useful";
    const note = await this.tell(who, whole, when, { id: next, cards, answers: id });
    const said = note.cards.filter((c) => c.action).map((c) => c.action).join(" ") || `${Cap(this.called(who))} has read it, and it stays there. There is nothing you need to do.`;
    await this.#save(who, await this.#conv(who, date), "CLOSED", said, { of: id, said, note: note.id });
    return { said, cards: note.cards };
  }

  /** End of the day. What the substitute learned waits at the desk that must approve it, in that desk's datapack. */
  async learn(date, text) {
    const by = this.klass.days.find((d) => d.date === date)?.substitute || "A substitute";
    const id = newId("L");
    const held = await Promise.all(DESKS.map((w) => this.read(w)));
    const who = approver(text, held.flatMap((h) => h.cards), this.klass.children);
    const cards = (await this.split(who, id, text, "", [], by)).map((c) => ({ ...c, since: date })); // for the days after this one
    await this.#save(who, await this.#conv(who, date), "LESSON", text, { id, text, by, date, cards });
    return { id, waiting: who, name: this.klass.desks[who].name };
  }

  /** Puts sentences in Meko's shared memory, where every agent of the substitute's datapack reads them. */
  async #share(date, texts) {
    const at = { datapack_id: this.packs.substitute, agent_id: "substitute", conversation_id: await this.#conv("substitute", date) };
    const kept = await Promise.all(texts.map((text) => this.meko.tool("memory_add", { ...at, text })));
    const ids = kept.flatMap((k) => (k.results || []).map((r) => r.id)).filter(Boolean);
    if (ids.length) await this.meko.tool("memory_promote", { ...at, memory_ids: ids });
    return ids;
  }

  /** That person says yes or no. Only then does it reach the next substitute, and Meko's shared memory. */
  async review(who, id, yes) {
    const lesson = (await this.read(who)).lessons.find((l) => l.id === id && !l.closed);
    if (!lesson) return null;
    const conv = await this.#conv(who, lesson.date);
    const cards = lesson.cards.filter((c) => c.action && !c.unread);
    let shared = [];
    if (yes) {
      for (const c of cards) await this.#save(who, conv, "CARD", c.action, c);
      shared = await this.#share(lesson.date, cards.map((c) => c.action));
    }
    await this.#save(who, conv, "CLOSED", yes ? "approved" : "not kept", { of: id, yes, shared });
    return { id, yes, cards: yes ? cards.length : 0 };
  }

  /** What one member of staff sees at their own desk. */
  async desk(who, date) {
    const h = await this.read(who);
    const all = decide([...h.cards, ...await this.#others(who)], date, this.klass.activities[dayOf(date)] || []); // another desk's news can end a line of this one
    const [said, kept, left] = [all.said, all.kept, all.left].map((list) => list.filter((c) => c.from === who));
    const state = new Map([...said.map((c) => [c.id, "said"]), ...kept.map((c) => [c.id, "kept"]), ...left.map((c) => [c.id, c.why])]);
    const notes = h.notes.filter((n) => !n.date || n.date === date).reverse().map((n) => ({ id: n.id, text: n.text, date: n.date,
      unread: h.cards.some((c) => c.note === n.id && c.unread),
      cards: h.cards.filter((c) => c.note === n.id).map((c) => ({ text: c.action, kind: c.kind, state: state.get(c.id) || (c.kind === "absent" ? `${c.child} is away` : c.kind === "back" ? `${c.child} is here` : "") })) }));
    const passed = h.lessons.filter((l) => l.closed?.yes && !h.gone.has(l.id)).map((l) => ({ id: l.id, text: l.text, by: l.by, date: l.date, cards: l.cards.filter((c) => c.action && !c.unread).map((c) => c.action) }));
    return { who, name: this.klass.desks[who].name, notes, passed, asked: h.asked.filter((q) => !q.closed).map(({ id, text, date }) => ({ id, text, date })),
      lessons: h.lessons.filter((l) => !l.closed).map((l) => ({ id: l.id, unread: l.cards.some((c) => c.unread), text: l.text, by: l.by, date: l.date, cards: l.cards.filter((c) => c.action && !c.unread).map((c) => c.action) })) };
  }
}
