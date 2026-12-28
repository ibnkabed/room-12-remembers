// The public copy of Room 12. Every visitor has their own; the class it opens with was written to Meko once, for all of them.
// It speaks like Meko (src/meko.js), so the school does not know the difference:
// - what the class already holds is read from seed/ready.json, with the ids Meko gave it, and costs no visitor a request;
// - what a visitor writes goes to Meko and to the visitor's own store;
// - when Meko does not answer, or its free allowance is used up, the visitor's store carries on alone, and says so.

export class Shelf {
  /** store: get(key), put(key, value), all(prefix) in order. meko may be null: then nothing leaves this copy. */
  constructor({ meko, ready, store, space, now = Date.now, pause = 60000 }) {
    Object.assign(this, { meko, ready, store, space, now, pause, away: 0 });
    this.who = Object.fromEntries(Object.entries(ready.packs).map(([w, id]) => [id, w]));
  }

  get live() { return Boolean(this.meko) && this.now() >= this.away; }

  /** One try at Meko. A fault gives it a minute's rest, so nobody waits for it twice. */
  async #try(work) {
    if (!this.live) return null;
    try { return await work(this.meko); } catch (e) { console.error("meko", e.message.slice(0, 120)); this.away = this.now() + this.pause; return null; }
  }
  async #add(prefix, value) {
    const n = ((await this.store.get("count")) || 0) + 1;
    await this.store.put("count", n);
    await this.store.put(`${prefix}:${String(n).padStart(6, "0")}`, value);
  }

  async records(pack) { return [...this.ready.desks[this.who[pack]] || [], ...await this.store.all(`row:${this.who[pack]}:`)].map((r) => structuredClone(r)); }

  /** A conversation is made in Meko only when there is something to put in it. session = <pack>-<space>-<day>. */
  async conversation(pack, agent, session, title) {
    const day = session.slice(`${pack}-${this.space}-`.length), key = `conv:${this.who[pack]}:${day}`;
    if (!(await this.store.get(key))) await this.store.put(key, { pack, agent, session, title, id: "" });
    return key;
  }
  async #real(key) {
    const c = await this.store.get(key);
    if (c.id || !this.live) return c.id;
    const id = await this.#try((m) => m.conversation(c.pack, c.agent, c.session, c.title));
    if (id) await this.store.put(key, { ...c, id });
    return id || "";
  }

  async remember(pack, agent, conv, kind, words, fields) {
    const id = await this.#real(conv), done = id && await this.#try((m) => m.remember(pack, agent, id, kind, words, fields));
    const memory = (done && done.results?.[0]?.id) || "";
    await this.#add(`row:${this.who[pack]}`, { kind, fields, memory });
    return { results: [{ id: memory }] };
  }

  /** The sheet every visitor opens with has its trace already. */
  written(seed) { return this.ready.turns.includes(seed); }

  async turn(pack, agent, conv, seed, input, output, reasoning, plan) {
    if (this.written(seed) || (await this.store.all(`turn:${conv}:`)).some((t) => t.seed === seed)) return {}; // one seed, one turn, as in Meko
    const id = await this.#real(conv), done = id && await this.#try((m) => m.turn(pack, agent, id, seed, input, output, reasoning, plan));
    await this.#add(`turn:${conv}`, { seed, input, output, reasoning, plan, started_at: new Date(this.now()).toISOString(), message_id: "", conversation: id || "", saved: Boolean(done) });
    return done || {};
  }

  /** The class's own thread, then the visitor's. Meko's words come first; the copy here only fills what Meko cannot show. */
  async thread(pack, conv) {
    const [, who, day] = conv.split(":"), base = this.ready.threads[`${who}:${day}`], out = [];
    if (base) out.push(...await this.#read(pack, base.conversation, base.turns));
    const mine = await this.store.all(`turn:${conv}:`), id = (await this.store.get(conv))?.id;
    if (mine.length) out.push(...await this.#read(pack, id, mine));
    return out;
  }
  async #read(pack, conversation, kept) {
    const seen = conversation && await this.#try((m) => m.thread(pack, conversation)), left = [...(seen || [])], out = [];
    for (const t of kept) { // in the order they were decided, each in Meko's own words when Meko shows it
      const at = left.findIndex((s) => String(s.plan) === String(t.plan)), live = at >= 0 && left.splice(at, 1)[0];
      out.push({ ...t, ...live, ...(t.started_at && { started_at: t.started_at }), conversation, live: Boolean(live) });
    }
    return [...out, ...left.map((t) => ({ ...t, conversation, live: true }))];
  }

  async tool(name, args) {
    if (name === "memory_promote") return {}; // Meko's shared memory is one for all visitors, and a stranger's words do not belong in it
    const [, who, day] = String(args.conversation_id || "").split(":");
    // A search needs a conversation only to be asked in, so it borrows the class's own and uses up none of the allowance.
    const id = (name === "context_search" && this.ready.threads[`${who}:${day}`]?.conversation) || (args.conversation_id ? await this.#real(args.conversation_id) : ""), out = id && await this.#try((m) => m.tool(name, { ...args, conversation_id: id }));
    if (out) return out;
    return name === "context_search" ? { results: { memory: [], knowledge_base: this.ready.handbook.map((chunk_text, i) => ({ id: `page${i + 1}`, chunk_text })) } } : { results: [] };
  }
}
