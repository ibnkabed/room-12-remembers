// The audit report of one morning, made from the decision traces alone: four agents, one page a person can follow.
// It reads what each agent wrote down when it decided, and checks the agents against each other. What was kept is counted, never told.
import { REASONS } from "./rules.js";

const byTime = (turns) => [...turns].sort((a, b) => (Date.parse(a.started_at) || 0) - (Date.parse(b.started_at) || 0));
const rows = (turn) => (turn?.plan || []).filter((p) => p.includes(" | ")).map((p) => p.split(" | "));
const isSheet = (t) => (t.plan || []).some((p) => p.startsWith("line ")) || (/^What do I need to know before the first bell\? /.test(t.input || "") && !/^The answer is /.test(t.reasoning || ""));
const markOf = (t) => (t?.plan || []).find((p) => p.startsWith("sheet ")) || "", flat = (s) => s.replace(/\s+/g, " ");
const whole = (words, n, total) => ({ words, n, total, ok: n === total });

/** The sheet as its trace tells it. */
export function lines(turn) {
  const said = new Map(String(turn?.output || "").split("\n").map((l) => /^(\d+)\. (.*)$/.exec(l)).filter(Boolean).map((m) => [Number(m[1]), m[2]]));
  return rows(turn).filter(([l]) => l.startsWith("line ")).map(([l, id, from, why, memory]) => ({ n: Number(l.slice(5)), id, from, why, memory: /^[\w-]{8,}$/.test(memory || "") && memory !== "undefined" ? memory : "", text: said.get(Number(l.slice(5))) || "" }));
}
/** A desk that did not answer has a line of its own on the sheet and nothing in its trace. */
const silent = (l) => l.id.endsWith("-silent");

/** threads: { nurse, teacher, office, substitute }, each a list of turns. now: the lines on the sheet at this moment, mark: the name its turns carry, and heard: the last question, to know whether Meko shows them already. */
export function audit(threads, now, desks, mark = "", heard = "") {
  const mine = byTime(threads.substitute || []), sheets = mine.filter(isSheet), same = (t) => JSON.stringify(lines(t).map((l) => [l.id, l.text])) === JSON.stringify(now.map((l) => [l.id, flat(l.text)])) && (!mark || markOf(t) === mark);
  const turn = sheets.findLast(same) || sheets.at(-1), told = lines(turn);
  const turns = Object.fromEntries(desks.map((w) => {
    const all = byTime(threads[w] || []), of = markOf(turn), need = told.filter((l) => l.from === w && !silent(l)).map((l) => l.id);
    if (of) return [w, all.findLast((t) => markOf(t) === of)]; // four turns of one decision carry one mark
    return [w, all.findLast((t) => { const has = new Set(rows(t).map(([id]) => id)); return need.every((id) => has.has(id)); }) || all.at(-1)];
  }));
  const rule = new Map(desks.flatMap((w) => rows(turns[w]).map(([id, why]) => [`${w} ${id}`, why])));
  const spoken = told.filter((l) => !silent(l)), agree = spoken.filter((l) => rule.get(`${l.from} ${l.id}`) === l.why);
  // A desk's trace can hold a line that later left the sheet. Only what the rules call private was kept.
  const kept = desks.flatMap((w) => rows(turns[w]).filter(([id, why]) => why.startsWith("private") && !told.some((l) => l.id === id)).map(([id, why]) => ({ from: w, id, why })));
  const asked = mine.map((t) => [t, /^The answer is (known|withheld|unknown)/.exec(t.reasoning || "")?.[1]]).filter(([, kind]) => kind).map(([t, kind]) => ({ kind, text: t.input, answer: t.output, at: t.started_at, message: t.message_id }));
  const versions = [];
  for (const t of sheets) {
    const l = lines(t).map((x) => x.text), last = versions.at(-1);
    if (last && JSON.stringify(last.l) === JSON.stringify(l)) continue;
    versions.push({ l, at: t.started_at, message: t.message_id, more: last ? l.filter((x) => !last.l.includes(x)).length : l.length, less: last ? last.l.filter((x) => !l.includes(x)).length : 0 });
  }
  const used = [turn, ...desks.map((w) => turns[w])].filter(Boolean);
  return {
    ready: Boolean(turn) && same(turn) && desks.every((w) => turns[w]) && (!heard || mine.some((t) => (t.plan || []).includes(heard))) && agree.length === spoken.length, lines: told, kept, asked, away: (turn?.plan || []).filter((p) => p.startsWith("away ")).map((p) => p.slice(5)), versions: versions.map(({ l, ...v }) => ({ ...v, lines: l.length })), decisions: told.length + kept.length + asked.length,
    checks: [
      whole("lines are also in the trace of the desk that said them, with the same rule", agree.length, spoken.length),
      whole("lines are free of the medical, family and legal words the program watches for", told.filter((l) => l.text && !REASONS.test(l.text)).length, told.length),
      whole("traces were read from Meko just now", used.filter((t) => t.live !== false).length, used.length),
    ],
    turns: [["substitute", turn], ...desks.map((w) => [w, turns[w]])].filter(([, t]) => t).map(([who, t]) => ({ who, message: t.message_id || "", conversation: t.conversation || "", at: t.started_at, live: t.live !== false })),
  };
}
