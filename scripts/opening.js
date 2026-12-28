// Names the opening sheets in seed/ready.json again, after a change in how a trace is named. Nothing is sent anywhere: the class and its traces stay as they are.
import { readFile, writeFile } from "node:fs/promises";
import { School } from "../src/school.js";
import { Shelf } from "../src/shelf.js";

const file = new URL("../seed/ready.json", import.meta.url), text = await readFile(file, "utf8"), ready = JSON.parse(text);
const klass = JSON.parse(await readFile(new URL("../seed/class.json", import.meta.url), "utf8")), seeds = [], rows = new Map();
const store = { get: async (k) => rows.get(k), put: async (k, v) => void rows.set(k, v), all: async () => [] };
const shelf = new Shelf({ meko: null, ready: { ...ready, turns: [] }, store, space: "v1" });
shelf.turn = async (...a) => { seeds.push(a[3]); return {}; };
const school = new School({ meko: shelf, ask: async () => { throw new Error("no model is needed here"); }, packs: ready.packs, klass, space: "v1", picks: { ...ready.picks } });
for (const d of klass.days) await school.sheet(d.date);
if (!/"turns": ?\[\s*"[^\]]*\]/.test(text)) throw new Error("seed/ready.json has no list of seeds");
await writeFile(file, text.replace(/"turns": ?\[\s*"[^\]]*\]/, `"turns": ${JSON.stringify(seeds)}`));
console.log(seeds);
