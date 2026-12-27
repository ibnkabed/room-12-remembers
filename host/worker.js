// The public site on Cloudflare. Each visitor gets a Room of their own; the Gate counts what the free allowances have left today.
//   MEKO_API_KEY is a secret of the Worker. Without it the site still works, on each visitor's own store, and says so.
import { DurableObject } from "cloudflare:workers";
import klass from "../seed/class.json";
import ready from "../seed/ready.json";
import { openApp } from "../src/app.js";
import { Meko } from "../src/meko.js";
import { Shelf } from "../src/shelf.js";

const SAFE = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" };
const say = (error, status) => new Response(JSON.stringify({ error }), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const DAY = 86400000, WEEK = 7 * DAY;
const MODELS = ["@cf/zai-org/glm-4.7-flash", "@cf/google/gemma-4-26b-a4b-it"]; // both cost nothing within the daily allowance
const A_DAY = 7000; // of the 10,000 neurons a day that cost nothing
const WRITES = 60;  // for one visitor in one day

/** Counts the model's work for everybody, one day at a time. */
export class Gate extends DurableObject {
  async spent(more = 0) {
    const day = Math.floor(Date.now() / DAY), held = (await this.ctx.storage.get("spent")) || {}, now = { day, neurons: (held.day === day ? held.neurons : 0) + more };
    if (more) await this.ctx.storage.put("spent", now);
    return now.neurons;
  }
}

export class Room extends DurableObject {
  #open(space) {
    if (this.handle) return this.handle;
    const kv = this.ctx.storage, gate = this.env.GATE.get(this.env.GATE.idFromName("gate"));
    const store = { get: (k) => kv.get(k), put: (k, v) => kv.put(k, v), all: async (prefix) => [...(await kv.list({ prefix })).values()] };
    const meko = this.env.MEKO_API_KEY ? new Meko({ key: this.env.MEKO_API_KEY, patient: false }) : null;
    const ask = async (system, input) => {
      if (await gate.spent() > A_DAY) throw new Error("the model's allowance for today is used up");
      let last;
      for (const name of [MODELS[0], MODELS[0], MODELS[1]]) {
        try {
          const r = await this.env.AI.run(name, { temperature: 0, max_tokens: 1500, chat_template_kwargs: { enable_thinking: false }, messages: [{ role: "system", content: system }, { role: "user", content: JSON.stringify(input) }] });
          await gate.spent(r.usage?.neurons ?? 60);
          const text = r.choices?.[0]?.message?.content ?? r.response ?? "";
          return typeof text === "object" ? text : JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
        } catch (e) { last = e; console.error("model", name, e.message.slice(0, 120)); }
      }
      throw last;
    };
    return (this.handle = openApp({ meko: new Shelf({ meko, ready, store, space }), ask, packs: ready.packs, klass, version: this.env.VERSION, picks: { ...ready.picks } }));
  }

  async fetch(request) {
    const url = new URL(request.url), kv = this.ctx.storage;
    if (request.method === "POST") {
      const day = Math.floor(Date.now() / DAY), used = (await kv.get("used")) || {}, n = used.day === day ? used.n : 0;
      if (n >= WRITES) return say("This copy has had a full day. Come back tomorrow, or start a new copy.", 429);
      await kv.put("used", { day, n: n + 1 });
      await kv.setAlarm(Date.now() + WEEK);
    }
    return this.#open(url.searchParams.get("space"))(request);
  }

  /** A week after the last word, the copy is erased. */
  async alarm() { await this.ctx.storage.deleteAll(); this.handle = null; }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    let reply;
    if (url.pathname.startsWith("/api/")) {
      const space = url.searchParams.get("space") || "", from = request.headers.get("CF-Connecting-IP") || "nobody";
      if (url.pathname === "/api/room") reply = new Response(JSON.stringify({ room: klass.room, bell: klass.bell, days: klass.days, desks: klass.desks, version: env.VERSION, copies: true }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
      else if (!/^v[a-z0-9]{20,36}$/.test(space)) reply = say("That room does not exist.", 400);
      else if (Number(request.headers.get("Content-Length") || 0) > 20000) reply = say("That is too long.", 413);
      else if (!(await env[request.method === "POST" ? "WRITING" : "READING"].limit({ key: from })).success) reply = say("That was fast. Try again in a minute.", 429);
      else reply = await env.ROOMS.get(env.ROOMS.idFromName(space)).fetch(request);
    } else if (request.method !== "GET" && request.method !== "HEAD") reply = new Response("Not found", { status: 404 });
    else reply = await env.ASSETS.fetch(request);
    const out = new Response(reply.body, reply);
    for (const [k, v] of Object.entries(SAFE)) out.headers.set(k, v);
    return out;
  },
};
