import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { Meko } from "../src/meko.js";

test("too many requests: the same request waits its turn, then is done once", async () => {
  let asked = 0;
  const server = createServer((q, r) => { asked++; r.statusCode = asked === 1 ? 429 : 200; r.end(asked === 1 ? '{"error":{"message":"too many requests for this token; retry after 1s"}}' : '{"data":[7]}'); });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const meko = new Meko({ api: `http://127.0.0.1:${server.address().port}`, key: "x" });
  assert.deepEqual(await meko.get("/memories"), [7]);
  assert.equal(asked, 2);
  server.close();
});
