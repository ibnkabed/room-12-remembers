import { createServer } from "node:http";
import test from "node:test";
import assert from "node:assert/strict";
import { Meko } from "../src/meko.js";
import { School } from "../src/school.js";

const say = (o, isError = false) => new Response(JSON.stringify({ result: { isError, content: [{ text: JSON.stringify(o) }] } }));

test("a conversation Meko cannot see yet is tried again, another fault is not", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => (++calls < 3 ? say({ error: "not_found", detail: "Conversation x not found" }, true) : say({ id: "m" })));
  assert.deepEqual(await new Meko({ key: "k" }).tool("conversation_add_message", {}), { id: "m" });
  assert.equal(calls, 3);
  calls = 0;
  globalThis.fetch.mock.mockImplementation(async () => { calls++; return say({ error: "denied", detail: "no" }, true); });
  await assert.rejects(new Meko({ key: "k" }).tool("memory_add", {}), /denied/);
  assert.equal(calls, 1);
});
test("the sheet arrives even when its trace cannot be saved", async (t) => {
  t.mock.method(console, "error", () => {});
  const fields = { space: "main", id: "N.0", note: "N", from: "nurse", kind: "safety", child: "", date: "", action: "Ring 114.", days: [], activity: "", replaces: [], learnedBy: "" };
  const meko = { records: async (p) => (p === "n" ? [{ kind: "CARD", memory: "m1", fields }] : []), conversation: async () => "c", turn: async () => { throw new Error("away"); }, tool: async () => ({}) };
  const klass = { room: "Room 12", bell: "8:05", children: [], activities: {}, days: [{ date: "2027-01-11", substitute: "Maya" }], desks: { nurse: { name: "N", called: "the nurse" }, teacher: { name: "T", called: "the class teacher" }, office: { name: "O", called: "the office" } } };
  const s = await new School({ meko, ask: async () => ({}), packs: { nurse: "n", teacher: "t", office: "o", substitute: "s" }, klass }).sheet("2027-01-11");
  assert.deepEqual([s.traced, s.first[0].text], [false, "Ring 114."]);
});
test("a dropped line is tried again, and a record written twice is read once", async (t) => {
  let calls = 0;
  const row = { id: "1", data: 'NOTE hello || {"space":"main","id":"N1","at":"1"}' };
  t.mock.method(globalThis, "fetch", async () => { if (++calls === 1) throw new TypeError("fetch failed"); return new Response(JSON.stringify({ data: { memories: [row, { ...row, id: "2" }] } })); });
  assert.equal((await new Meko({ key: "k" }).records("p", "main")).length, 1);
  assert.equal(calls, 2);
});

test("too many requests: the same request waits its turn, then is done once", async () => {
  let asked = 0;
  const server = createServer((q, r) => { asked++; r.statusCode = asked === 1 ? 429 : 200; r.end(asked === 1 ? '{"error":{"message":"too many requests for this token; retry after 1s"}}' : '{"data":[7]}'); });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const meko = new Meko({ api: `http://127.0.0.1:${server.address().port}`, key: "x" });
  assert.deepEqual(await meko.get("/memories"), [7]);
  assert.equal(asked, 2);
  server.close();
});
