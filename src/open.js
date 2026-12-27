// Puts the pieces together from the environment. README lists the names.
import { readFile } from "node:fs/promises";
import { Meko } from "./meko.js";
import { openModel } from "./model.js";

const root = new URL("..", import.meta.url);
export const readJson = async (path) => JSON.parse(await readFile(new URL(path, root), "utf8"));

export async function open(env = process.env) {
  for (const name of ["MEKO_API_KEY", "MODEL_URL", "MODEL_NAME"]) if (!env[name]) throw new Error(`Set ${name}. See README.md.`);
  const meko = new Meko({ mcp: env.MEKO_MCP_URL || undefined, api: env.MEKO_API_URL || undefined, key: env.MEKO_API_KEY });
  const ask = openModel({ url: env.MODEL_URL, name: env.MODEL_NAME, key: env.MODEL_KEY, headers: JSON.parse(env.MODEL_HEADERS || "{}"), extra: JSON.parse(env.MODEL_EXTRA || "{}") });
  const name = env.DATAPACKS || "room12-{who}";
  const packs = await meko.packs(Object.fromEntries(["nurse", "teacher", "office", "substitute"].map((w) => [w, name.replace("{who}", w)])));
  const klass = await readJson("seed/class.json");
  const version = await readJson("public/version.json").then((v) => v.full, async () => `${(await readJson("package.json")).version} (not stamped)`);
  return { meko, ask, packs, klass, version };
}
