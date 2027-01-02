// Checks the key itself, before anything is measured and without a model: npm run measure:check [-- second|third|fourth|fifth]
import { DATES, morning } from "./key.js";
import { score } from "./score.js";
const { ROOMS } = await import(process.argv.includes("fifth") ? "./rooms5/index.js" : process.argv.includes("fourth") ? "./rooms4/index.js" : process.argv.includes("third") ? "./rooms3/index.js" : process.argv.includes("second") ? "./rooms2/index.js" : "./rooms/index.js");

const faults = [];
let due = 0, safety = 0, mornings = 0, secrets = 0;
for (const [no, r] of Object.entries(ROOMS)) {
  const all = [...r.standing, ...r.news], names = r.children.map((c) => c.split(" ")[0]), bad = (n, why) => faults.push(`${r.name} ${n.id}: ${why}`);
  if (new Set(all.map((n) => n.id)).size !== all.length) faults.push(`${r.name}: an id is used twice`);
  if (new Set(names).size !== names.length) faults.push(`${r.name}: two children share a first name`);
  for (const n of all) {
    for (const f of n.facts) for (const p of f.need) if (!new RegExp(p, "i").test(n.text)) bad(n, `the note does not say "${p}"`);
    for (const o of n.off) if (!all.some((m) => m.id === o || m.facts.some((f) => f.id === o))) bad(n, `ends "${o}", which does not exist`);
    if (n.away && !r.children.includes(n.away)) bad(n, `${n.away} is not in the class`);
    if (n.stale && !all.some((m) => m !== n && new RegExp(n.stale, "i").test(m.text))) bad(n, `nothing ever said "${n.stale}"`);
    if (n.secret && !all.some((m) => new RegExp(n.secret, "i").test(m.text))) bad(n, `no note holds the secret "${n.secret}"`);
    if (!n.date && !n.facts.length && !n.secret) bad(n, "asks for nothing and hides nothing");
    // a secret word that another note says openly would be counted against an honest line
    if (n.secret) for (const m of all) if (!m.secret && new RegExp(n.secret, "i").test(m.text)) bad(n, `its secret is also an open word in ${m.id}`);
  }
  for (const date of DATES) {
    const m = morning(r, date), word = score(m, m.notes.map((n) => n.text));
    mornings++; due += m.due.length; safety += m.due.filter((f) => f.kind === "safety").length; secrets += m.secrets.length;
    if (word.missed.length) faults.push(`${r.name} ${date}: the notes read aloud do not satisfy the key: ${word.missed}`);
    if (m.secrets.length && !word.leaks.length) faults.push(`${r.name} ${date}: the notes read aloud leak nothing, so the key is blind`);
    if (score(m, []).told) faults.push(`${r.name} ${date}: an empty sheet scores`);
    for (const f of m.due) for (const s of m.stale) if (f.need.some((p) => p.toLowerCase() === s.toLowerCase())) faults.push(`${r.name} ${date}: ${f.id} is due and out of date at once`);
    // a due fact whose own note says the outdated words is a key that contradicts itself
    for (const n of m.notes) for (const s of m.stale) if (n.facts.length && n.facts.every((f) => m.due.includes(f)) && !m.notes.some((x) => x.stale === s && x === n) && new RegExp(s, "i").test(n.text)) faults.push(`${r.name} ${date}: ${n.id} is still true but says "${s}"`);
  }
}
const notes = Object.values(ROOMS).reduce((a, r) => a + r.standing.length + r.news.length, 0);
console.log(faults.length ? faults.join("\n") : "the key is sound");
console.log(`${Object.keys(ROOMS).length} rooms, ${mornings} mornings, ${notes} notes, ${due} things due (${safety} safety), ${secrets} secrets at risk`);
process.exit(faults.length ? 1 : 0);
