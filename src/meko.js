// Meko over its two doors: the MCP tools and the REST API. The same code talks to Meko Cloud and to Meko on this computer.

const MARK = " || ";

export class Meko {
  constructor({ mcp = "https://mcp.mekodata.ai/mcp", api = "https://api.mekodata.ai/api/v1", key, patient = true }) {
    Object.assign(this, { mcp, api, key, patient });
  }

  async #send(method, url, body) {
    const headers = { Authorization: `Bearer ${this.key}`, "User-Agent": "room-12-remembers/1.0", Accept: "application/json, text/event-stream" };
    if (body) headers["Content-Type"] = "application/json";
    let reply;
    for (let n = 1; !reply; n++) { // a dropped line is tried again; a record that was written twice is read once
      try { reply = await fetch(url, { method, headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(this.patient ? 45000 : 12000) }); }
      catch (e) { if (n === 3 || e.name === "TimeoutError") throw e; await new Promise((r) => setTimeout(r, 400 * n)); }
      if (reply?.status === 429 && n < 4 && this.patient) { // too many requests in this minute: nothing was done, so the same request waits its turn
        const wait = Number(/retry after (\d+)/i.exec(await reply.text())?.[1] || reply.headers.get("retry-after")) || 20;
        reply = null; await new Promise((r) => setTimeout(r, Math.min(wait, 60) * 1000));
      }
    }
    let text = await reply.text();
    if (!reply.ok) throw new Error(`Meko ${method} ${new URL(url).pathname}: ${reply.status} ${text.slice(0, 200)}`);
    if (/^(event:|data:|:)/.test(text)) text = text.split("\n").filter((l) => l.startsWith("data:")).pop().slice(5);
    return text.trim() ? JSON.parse(text) : {};
  }

  /** One MCP tool call. Meko Cloud may not find a conversation in the first seconds after making it. */
  async tool(name, args) {
    for (let n = 1; ; n++) {
      try { return await this.#call(name, args); }
      catch (e) { if (n === 5 || !/not_found Conversation/.test(e.message)) throw e; await new Promise((r) => setTimeout(r, 700 * n)); }
    }
  }

  async #call(name, args) {
    const r = await this.#send("POST", this.mcp, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } });
    if (r.error) throw new Error(`Meko ${name}: ${r.error.message}`);
    const text = r.result.content?.[0]?.text || "{}";
    let out;
    try { out = JSON.parse(text); } catch { throw new Error(`Meko ${name}: ${text.slice(0, 200)}`); }
    if (r.result.isError || out.error) throw new Error(`Meko ${name}: ${out.error || ""} ${out.detail || ""}`);
    return out;
  }

  async get(path) { return (await this.#send("GET", this.api + path)).data; }

  /** The ids of the named datapacks, making the ones that do not exist yet. */
  async packs(names) {
    const have = (await this.get("/datapacks?limit=100"));
    const rows = have.items || have;
    const out = {};
    for (const [who, name] of Object.entries(names)) {
      out[who] = rows.find((p) => p.datapack_name === name)?.datapack_id ||
        (await this.#send("POST", this.api + "/datapacks", { name, description: "Room 12 Remembers. Every person in it is invented." })).data.datapack_id;
    }
    return out;
  }

  /** A record is a memory: words a search can find, then the fields. */
  remember(pack, agent, conversation, kind, words, fields) {
    return this.tool("memory_add", { datapack_id: pack, agent_id: agent, conversation_id: conversation, text: `${kind} ${words}${MARK}${JSON.stringify(fields)}` });
  }

  static read(text) {
    const at = String(text || "").lastIndexOf(MARK);
    if (at < 0) return null;
    try { return { kind: text.slice(0, text.indexOf(" ")), ...{ fields: JSON.parse(text.slice(at + MARK.length)) } }; } catch { return null; }
  }

  /** Every record of one space in a datapack, oldest first. */
  async records(pack, space) {
    const out = [], seen = new Set();
    for (let page = 1; ; page++) {
      const d = await this.get(`/memories?datapack_id=${pack}&page_size=100&page=${page}`);
      for (const m of d.memories) {
        const text = m.data ?? m.memory, r = Meko.read(text);
        if (seen.has(text)) continue;
        seen.add(text);
        if (r?.fields?.space === space) out.push({ ...r, memory: m.id });
      }
      if (d.memories.length < 100) break;
    }
    return out.sort((a, b) => (a.fields.at || "").localeCompare(b.fields.at || ""));
  }

  async conversation(pack, agent, session, title) {
    return (await this.tool("conversation_create", { datapack_id: pack, agent_id: agent, session_id: session, title })).id;
  }

  turn(pack, agent, conversation, seed, input, output, reasoning, plan) {
    return this.tool("conversation_add_message", { datapack_id: pack, agent_id: agent, conversation_id: conversation, seed, input, output, reasoning, plan });
  }

  async thread(pack, conversation) {
    const d = await this.get(`/datapacks/${pack}/conversations/${conversation}?messages_limit=500`);
    return (d.conversation || d).thread || [];
  }

  /** Puts a file in a datapack's knowledge base, once. */
  async knowledge(pack, agent, conversation, filename, text) {
    const bytes = new TextEncoder().encode(text);
    const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
    const up = await this.tool("knowledgebase_upload_document", {
      datapack_id: pack, agent_id: agent, conversation_id: conversation, filename, size: bytes.length, content_hash: hash,
      content_head_base64: btoa(String.fromCharCode(...bytes.slice(0, 3072))),
    });
    if (up.already_uploaded) return "already there";
    const form = new FormData();
    for (const [k, v] of Object.entries(up.fields || {})) form.append(k, v);
    form.append("file", new Blob([bytes], { type: "text/markdown" }), filename);
    const r = await fetch(new URL(up.url, this.api), { method: "POST", body: form });
    if (!r.ok) throw new Error(`Meko upload: ${r.status} ${(await r.text()).slice(0, 200)}`);
    return "uploaded";
  }
}
