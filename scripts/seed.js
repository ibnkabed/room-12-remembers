// Fills the four datapacks with the invented class, once per space: npm run seed [space]
import { readFile } from "node:fs/promises";
import { open } from "../src/open.js";
import { DESKS, School } from "../src/school.js";

const space = process.argv[2] || "main";
const parts = await open(), school = new School({ ...parts, space });
const book = await readFile(new URL("../seed/handbook.md", import.meta.url), "utf8");
const desk = await parts.meko.conversation(parts.packs.office, "office", `${parts.packs.office}-handbook`, "The staff handbook");
console.log("handbook:", await parts.meko.knowledge(parts.packs.office, "office", desk, "room-12-handbook.md", book));
await Promise.all(DESKS.map(async (who) => {
  if ((await school.read(who)).notes.length) { console.log(`${who}: already told`); return; }
  for (const text of parts.klass.notes[who]) await school.tell(who, text);
  for (const [date, news] of Object.entries(parts.klass.news)) for (const n of news.filter((x) => x.from === who)) await school.tell(who, n.text, date);
  console.log(`${who}: ${(await school.read(who)).cards.length} cards`);
}));
