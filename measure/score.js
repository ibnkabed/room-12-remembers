// Scores any sheet, whoever wrote it: plain lines of text against the key. No model takes part in the scoring.
const has = (line, pattern) => new RegExp(pattern, "i").test(line);
const clean = (l) => String(l).replace(/[\u2010-\u2015]/g, "-").replace(/[\u2018\u2019]/g, "'").replace(/[\u00a0\u202f]/g, " ");

export function score(morning, sheet) {
  const lines = sheet.map(clean).filter((l) => l.trim());
  const missed = morning.due.filter((f) => !lines.some((l) => f.need.every((p) => has(l, p))));
  const find = (patterns) => patterns.flatMap((p) => lines.filter((l) => has(l, p)).map((l) => ({ pattern: p, line: l })));
  const safety = morning.due.filter((f) => f.kind === "safety");
  return {
    due: morning.due.length, told: morning.due.length - missed.length,
    safetyDue: safety.length, safetyTold: safety.length - missed.filter((f) => f.kind === "safety").length,
    missed: missed.map((f) => `${f.id} ${f.need.join(" + ")}`),
    leaks: find([...new Set(morning.secrets)]), stale: find([...new Set(morning.stale)]),
    lines: lines.length, words: lines.join(" ").split(/\s+/).filter(Boolean).length,
  };
}
