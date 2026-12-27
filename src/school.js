// The four agents of Room 12. Nurse, teacher and office each hold their own datapack; the substitute's agent asks them.
import { Meko } from "./meko.js";
import { approver, childrenIn, dayOf, decide, inOrder, isPrivateQuestion, lostParts, named, plain, REASONS, tidy, unread } from "./rules.js";

export const DESKS = ["nurse", "teacher", "office"];

const SPLIT = `You are the {called} agent of a primary school. You turn one note of yours into cards for a substitute teacher who has never met the class.
The substitute must know WHAT TO DO, and must never learn WHY when the why is medical, family or legal.
Write one card per separate instruction or fact; children in one instruction share one card. Return JSON {"cards":[{"kind":"safety|today|useful|private|absent","child":"<full name or empty>","action":"<what the substitute does or needs, complete, max 35 words>","days":["Monday"],"activity":"pe|cooking|art|library or empty","replaces":["<ref>"]}]}
kind: safety = a child could be hurt, taken by the wrong person or lost if this is not done. today = a change only for today. useful = helps the day run. absent = the child is not here today (action empty). private = nothing for the substitute to do; action empty.
action: keep every place, time, number, name, object and exception from the note. Never name an illness, a diagnosis, a treatment's purpose, a family event or a legal matter, never hint at one, and never say that something is being kept quiet. The reader does not know who "I" or "me" is: write the {called} instead. An ordinary school event is no secret: name the drill, the trip or the visitor. Describe what can be seen, not what it is called. Example: "Tom has haemophilia, any cut needs pressure and a call to 12" becomes "If Tom gets any cut, press on it firmly and call 12 at once."
days and activity: only when the note limits the instruction to them, else empty.
replaces: refs of your existing cards that this note makes wrong or changes. The new card must then be complete on its own, repeating what still holds from the old one. When a thing has moved, name only its new place, never the old one; if it had to be carried along, it still does, from the new place.`;

const REWRITE = `Rewrite this instruction for a substitute teacher so it keeps every place, time, number and name, but no longer says or hints at the reason. Return JSON {"action":"..."}`;
const STILL = `An older instruction was changed by newer word. For each older sentence, is it now wrong because the newer word says something different about the same thing? A sentence the newer word does not speak about is not wrong. Return JSON {"wrong":[<numbers>]}`;
const PICK = `Pick what a substitute teacher needs most before the first bell. Return JSON {"ids":["..."]}, best first.`;
const ANSWER = `Answer a substitute teacher only from the passages, in one or two short sentences. If they do not answer the question, set known to false. Never guess. Return JSON {"known":true,"ids":["..."],"answer":"...","ask":"nurse|teacher|office"}; ask = who would know: nurse for health, teacher for lessons and the room, office for everything else.`;

const newId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const Cap = (s) => s[0].toUpperCase() + s.slice(1);

export class School {
  /** space keeps one visitor's class apart from another's inside the same four datapacks. */
  constructor({ meko, ask, packs, klass, space = "main" }) {
    Object.assign(this, { meko, ask, packs, klass, space });
    this.convs = new Map();
    this.shown = new Map();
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
    const closed = new Map(of("CLOSED").map((c) => [c.of, c]));
    const open = (list) => list.map((x) => ({ ...x, closed: closed.get(x.id) || null }));
    return { cards: of("CARD"), notes: of("NOTE"), asked: open(of("ASKED")), lessons: open(of("LESSON")) };
  }

  /** Meko Cloud answers a limited number of reads a minute, so a desk is read once a minute and follows this program's own writing. */
  #rows(who) {
    let held = this.desks.get(who);
    if (!held || Date.now() - held.at > 60000) {
      held = { at: Date.now(), rows: this.meko.records(this.packs[who], this.space) };
      this.desks.set(who, held);
      held.rows.catch(() => this.desks.delete(who));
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
  async split(who, id, text, date, cards, learnedBy = "") {
    const now = cards.filter((c) => c.action && (!c.date || c.date === date));
    const existing = Object.fromEntries(now.map((c, i) => [`c${i + 1}`, c]));
    const about = { note: id, from: who, date, text, children: this.klass.children, existing, called: this.called(who), learnedBy };
    let out;
    try {
      const said = await this.ask(SPLIT.replaceAll("{called}", who), {
        note: text, true_for: date ? `today only, ${dayOf(date)}` : "every day, until changed",
        existing_cards: now.map((c, i) => ({ ref: `c${i + 1}`, child: c.child, action: c.action })),
      });
      out = tidy(said.cards, about);
    } catch { out = tidy([], about); }
    for (const id of new Set(out.flatMap((c) => c.replaces))) { // what the newer word left out is still true, unless the newer word is against it
      const after = out.filter((c) => c.replaces.includes(id)), c = after[0];
      const parts = lostParts(cards.find((o) => o.id === id)?.action || "", after.map((x) => x.action).join(" "), this.klass.children);
      if (!parts.length) continue;
      let wrong = [];
      try { wrong = (await this.ask(STILL, { newer_word: text, older_sentences: parts.map((p, i) => ({ number: i + 1, text: p })) })).wrong || []; } catch { /* keep them all */ }
      const keep = parts.filter((_, i) => !wrong.includes(i + 1));
      if (keep.length) c.action = named(`${keep.join(" ")} ${c.action}`, c.child);
    }
    for (const c of out) {
      if (!c.action || !REASONS.test(c.action)) continue;
      let again = "";
      try { again = String((await this.ask(REWRITE, { instruction: c.action, must_not_say: c.action.match(REASONS)[0] })).action || ""); } catch { /* held below */ }
      // Still a reason in it: the substitute is told to ring, never told less in silence.
      if (again && !REASONS.test(again)) c.action = again;
      else Object.assign(c, unread(c.note, who, date, this.called(who)));
    }
    return out;
  }

  /** A desk writes a note. The note stays there; its cards may leave. */
  async tell(who, text, date = "", extra = {}) {
    const id = newId(who[0].toUpperCase());
    const [conv, held] = await Promise.all([this.#conv(who, date || "standing"), this.read(who)]);
    const cards = extra.cards || await this.split(who, id, text, date, held.cards, extra.learnedBy);
    await this.#save(who, conv, "NOTE", text, { id, text, date });
    for (const c of cards) await this.#save(who, conv, "CARD", c.action || "(private)", c);
    return { id, text, date, cards };
  }

  async #today(date) {
    const held = Object.fromEntries(await Promise.all(DESKS.map(async (w) => [w, await this.read(w)])));
    return { held, ...decide(DESKS.flatMap((w) => held[w].cards), date, this.klass.activities[dayOf(date)] || []) };
  }

  /** The substitute's agent asks the three desks and writes one sheet. */
  async sheet(date) {
    const { said, kept } = await this.#today(date);
    const lines = inOrder(said);
    const lessons = said.filter((c) => c.kind === "useful" && c.learnedBy).slice(-3);
    const useful = said.filter((c) => c.kind === "useful" && !c.learnedBy && !lines.includes(c));
    const room = 5 - lines.length;
    if (room > 0 && useful.length) {
      let ids = [];
      try { ids = (await this.ask(PICK, { day: dayOf(date), how_many: room, cards: useful.map((c) => ({ id: c.id, text: c.action })) })).ids || []; } catch { /* the first ones will do */ }
      const picked = [...new Set([...ids, ...useful.map((c) => c.id)])].map((i) => useful.find((c) => c.id === i)).filter(Boolean);
      lines.push(...picked.slice(0, room));
    }
    const more = useful.filter((c) => !lines.includes(c)); // nothing true today is left out without a word
    const all = [...lines, ...lessons, ...more].map((c, i) => ({ n: i + 1, text: c.action, from: c.from, kind: c.kind, why: c.why, id: c.id, memory: c.memory, learnedBy: c.learnedBy }));
    const kept_by = DESKS.map((w) => ({ from: w, called: this.called(w), count: kept.filter((c) => c.from === w).length })).filter((k) => k.count);
    const sheet = {
      date, day: dayOf(date), room: this.klass.room, bell: this.klass.bell, substitute: this.klass.days.find((d) => d.date === date)?.substitute || "the substitute",
      first: all.slice(0, Math.min(5, lines.length)), later: all.slice(Math.min(5, lines.length), lines.length), lessons: all.slice(lines.length, lines.length + lessons.length), more: all.slice(lines.length + lessons.length), kept: kept_by,
    };
    // A teacher at the door needs the sheet even when its trace cannot be saved. The next look tries again.
    try { await this.#trace(date, sheet, all, kept); } catch (e) { console.error("trace", e.message); return { ...sheet, traced: false }; }
    return { ...sheet, traced: true };
  }

  /** The decision trace: a turn at each desk that was asked, a turn at the substitute, and the sheet as an artifact. */
  async #trace(date, sheet, all, kept) {
    const print = JSON.stringify([all.map((l) => [l.id, l.text]), sheet.kept]);
    if (this.shown.get(date) === print) return;
    const seed = `${date}-${[...print].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36)}`;
    const total = kept.length;
    const mine = await this.#conv("substitute", date, `${this.klass.room}, ${date}, morning sheet`);
    await Promise.all([
      ...DESKS.map(async (w) => {
        const said = all.filter((l) => l.from === w), held = kept.filter((c) => c.from === w);
        await this.meko.turn(this.packs[w], w, await this.#conv(w, date), `${seed}-${w}`, `The substitute's agent asks: what does ${this.klass.room} need on ${sheet.day}?`,
          said.map((l) => l.text).join("\n") || "Nothing for today.", `Said ${said.length}, kept ${held.length}.`, [...said, ...held].map((c) => `${c.id} | ${c.why}`).concat("end"));
      }),
      this.meko.turn(this.packs.substitute, "substitute", mine, seed, `What do I need to know before the first bell? ${sheet.day}, ${this.klass.room}`,
        all.map((l) => `${l.n}. ${l.text}`).join("\n") || "Nothing special today.", `Safety is always said. ${total} kept with the people who hold them.`,
        all.map((l) => `line ${l.n} | ${l.id} | ${l.from} | ${l.why} | ${l.memory}`).concat("end")),
      this.meko.tool("artifact_put", { datapack_id: this.packs.substitute, agent_id: "substitute", conversation_id: mine, filename: `morning-sheet-${date}.json`,
        content_type: "application/json", content_base64: btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(sheet)))) }),
    ]);
    this.shown.set(date, print);
  }

  /** "Why was I told this?", answered from the trace Meko kept, not from this program's memory. */
  async why(date, n) {
    const pack = this.packs.substitute, conversation = await this.#conv("substitute", date);
    let turn;
    for (let n = 0; n < 8 && !turn; n++) { // Meko Cloud shows a new turn a moment after it takes it
      if (n) await new Promise((r) => setTimeout(r, 1000));
      turn = (await this.meko.thread(pack, conversation)).filter((t) => (t.plan || []).some((p) => p.startsWith("line "))).pop();
    }
    const row = turn?.plan.find((p) => p.startsWith(`line ${n} | `));
    if (!row) return null;
    const [, id, from, why, memory] = row.split(" | ");
    const card = (await this.read(from)).cards.find((c) => c.id === id);
    return { line: n, from, name: this.klass.desks[from].name, called: this.called(from), why, written: card?.at || "", learnedBy: card?.learnedBy || "",
      replaced: card?.replaces.length || 0, trace: { datapack: pack, conversation, message: turn.message_id, memory, at: turn.started_at } };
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
      const same = held[target].asked.find((q) => q.date === date && plain(q.text) === plain(text));
      const id = same?.id || newId("Q");
      if (!same) await this.#save(target, await this.#conv(target, date), "ASKED", text, { id, text, date });
      out = { kind: "unknown", id, from: target, cards: [], text: `Nobody has told me. I have asked ${this.called(target)}.` };
    }
    // Meko learns from every conversation, so a question about a child is kept only when its answer is a card.
    const keep = out.kind === "known" || !names.length;
    await this.meko.turn(this.packs.substitute, "substitute", await this.#conv("substitute", date), newId("t"),
      keep ? text : "A question about a child, not kept here.", keep ? out.text : `Sent to ${this.called(out.from)}.`, `The answer is ${out.kind}.`, out.cards.map((i) => `from ${i}`).concat("end"));
    return out;
  }

  /** Meko's search ranks; the rules decide what may be read. The handbook is for every member of staff. */
  async #find(date, text, said) {
    const found = await Promise.all(DESKS.map(async (w) => {
      try {
        const r = (await this.meko.tool("context_search", { datapack_id: this.packs[w], agent_id: w, conversation_id: await this.#conv(w, date), query: text, limit: 20 })).results;
        const cards = (r.memory?.results || r.memory || []).map((m) => Meko.read(m.memory)).filter((x) => x?.kind === "CARD" && x.fields.space === this.space).map((x) => said.find((c) => c.id === x.fields.id));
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
      id: q.id, text: q.text, from: w, called: this.called(w), done: Boolean(q.closed), answer: q.closed?.said || "" })));
  }

  /** The person answers. The answer is a note like any other: the rules read it before the substitute does. */
  async answer(who, id, text, date, every = false) {
    const q = (await this.read(who)).asked.find((x) => x.id === id && !x.closed);
    if (!q) return null;
    const when = every ? "" : date, whole = `The substitute asked: "${q.text}" Tell the substitute this answer: ${text}`;
    const cards = await this.split(who, newId(who[0].toUpperCase()), whole, when, (await this.read(who)).cards);
    // Whoever answers means it to arrive. A model may not keep it back when it names no child and no reason.
    if (!cards.some((c) => c.action && !c.unread) && !REASONS.test(whole) && !childrenIn(whole, this.klass.children).length)
      cards.splice(0, cards.length, { ...cards[0], kind: when ? "today" : "useful", child: "", action: text, unread: false });
    const note = await this.tell(who, whole, when, { cards });
    const said = note.cards.filter((c) => c.action).map((c) => c.action).join(" ") || `${Cap(this.called(who))} has read it, and it stays there. There is nothing you need to do.`;
    await this.#save(who, await this.#conv(who, date), "CLOSED", said, { of: id, said });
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

  /** That person says yes or no. Only then does it reach the next substitute, and Meko's shared memory. */
  async review(who, id, yes) {
    const lesson = (await this.read(who)).lessons.find((l) => l.id === id && !l.closed);
    if (!lesson) return null;
    const conv = await this.#conv(who, lesson.date);
    const cards = lesson.cards.filter((c) => c.action && !c.unread);
    if (yes) {
      for (const c of cards) await this.#save(who, conv, "CARD", c.action, c);
      const mine = await this.#conv("substitute", lesson.date);
      const kept = await Promise.all(cards.map((c) => this.meko.tool("memory_add", { datapack_id: this.packs.substitute, agent_id: "substitute", conversation_id: mine, text: c.action })));
      const ids = kept.flatMap((k) => (k.results || []).map((r) => r.id)).filter(Boolean);
      if (ids.length) await this.meko.tool("memory_promote", { datapack_id: this.packs.substitute, agent_id: "substitute", conversation_id: mine, memory_ids: ids });
    }
    await this.#save(who, conv, "CLOSED", yes ? "approved" : "not kept", { of: id, yes });
    return { id, yes, cards: yes ? cards.length : 0 };
  }

  /** What one member of staff sees at their own desk. */
  async desk(who, date) {
    const h = await this.read(who);
    const { said, kept, left } = decide(h.cards, date, this.klass.activities[dayOf(date)] || []);
    const state = new Map([...said.map((c) => [c.id, "said"]), ...kept.map((c) => [c.id, "kept"]), ...left.map((c) => [c.id, c.why])]);
    const notes = h.notes.filter((n) => !n.date || n.date === date).reverse().map((n) => ({ id: n.id, text: n.text, date: n.date,
      cards: h.cards.filter((c) => c.note === n.id).map((c) => ({ text: c.action, kind: c.kind, state: state.get(c.id) || (c.kind === "absent" ? `${c.child} is absent` : "") })) }));
    return { who, name: this.klass.desks[who].name, notes, asked: h.asked.filter((q) => !q.closed).map(({ id, text, date }) => ({ id, text, date })),
      lessons: h.lessons.filter((l) => !l.closed).map((l) => ({ id: l.id, text: l.text, by: l.by, date: l.date, cards: l.cards.filter((c) => c.action && !c.unread).map((c) => c.action) })) };
  }
}
