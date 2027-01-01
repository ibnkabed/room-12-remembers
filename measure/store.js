// The program without Meko: the same Shelf the public site gives a visitor, kept in one file for each room so a stopped run goes on.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { openModel } from "../src/model.js";
import { readJson } from "../src/open.js";
import { Shelf } from "../src/shelf.js";

export async function openShelf(dir, env = process.env) {
  await mkdir(dir, { recursive: true });
  const full = await readJson("seed/ready.json"), ready = { packs: full.packs, handbook: full.handbook, desks: {}, threads: {}, turns: [] }; // nothing of Room 12's class
  const ask = openModel({ url: env.MODEL_URL, name: env.MODEL_NAME, key: env.MODEL_KEY, headers: JSON.parse(env.MODEL_HEADERS || "{}"), extra: JSON.parse(env.MODEL_EXTRA || "{}") });
  const of = async (space) => {
    const file = join(dir, `${space}.json`), kept = new Map(Object.entries(await readFile(file, "utf8").then(JSON.parse, () => ({}))));
    let line = Promise.resolve();
    const store = {
      get: async (k) => structuredClone(kept.get(k)),
      put: (k, v) => { kept.set(k, structuredClone(v)); return (line = line.then(() => writeFile(file, JSON.stringify(Object.fromEntries(kept))))); },
      all: async (prefix) => [...kept.keys()].filter((k) => k.startsWith(prefix)).sort().map((k) => structuredClone(kept.get(k))),
    };
    return new Shelf({ meko: null, ready, store, space });
  };
  return { ask, packs: ready.packs, klass: await readJson("seed/class.json"), version: await readJson("public/version.json").then((v) => v.full), of };
}
