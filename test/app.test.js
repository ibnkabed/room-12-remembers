import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { openApp } from "../src/app.js";

const klass = JSON.parse(await readFile(new URL("../seed/class.json", import.meta.url), "utf8"));
const none = new Proxy({}, { get: () => () => { throw new Error("nothing may be asked of Meko"); } });
const app = openApp({ meko: none, ask: () => { throw new Error("no model"); }, packs: {}, klass, version: "0" });
const send = async (path, body, type = "application/json") => (await app(new Request(`http://x/api/${path}`, body === undefined ? {} : { method: "POST", headers: { "Content-Type": type }, body }))).status;

test("a bad request is refused before it reaches Meko", async () => {
  for (const body of ["{", "null", "7", '{"who":"nurse","text":{"a":1}}', '{"who":["nurse"],"text":"hello"}', '{"who":"principal","text":"hello"}', '{"who":"nurse","text":"a"}', JSON.stringify({ who: "nurse", text: "a".repeat(601) })])
    assert.equal(await send("tell", body), 400, body.slice(0, 40));
  assert.equal(await send("tell", "who=nurse", "application/x-www-form-urlencoded"), 415);
  assert.equal(await send("room?space=../x"), 400);
  assert.equal(await send("sheet?date=2030-01-01"), 400);
  assert.equal(await send("nothing"), 404);
  assert.equal(await send("room"), 200);
});
