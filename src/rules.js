// The school's rules. No model decides what a substitute teacher is told: these functions do.

export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const dayOf = (date) => DAYS[new Date(date + "T12:00:00Z").getUTCDay()];

// General words for a medical, family or legal reason. A card holding one is written again once, then held back.
export const REASONS = new RegExp(
  "allerg|anaphyl|asthma|epilep|seizure|diabet|insulin|co?eliac|gluten|adhd|autis|dyslex|anxiety|anxious|panic|depress|counsel|" +
  "therap|diagnos|syndrome|disorder|surgery|hospital|concuss|injur|illness|\\bcourt\\b|custody|police|arrest|prison|divorc|" +
  "separated|separation|separating|shelter|homeless|foster|abus|funeral|\\bdied\\b|death|grief|griev|bereav|pregnan", "i");

// The writer says it is not for the classroom. Only a safety card may still leave such a note.
const STAYS = /\b(do|does|don't|doesn't) (not )?need (this|to know|to do anything)|\bfor my records\b|\b(do not|don't) (discuss|share|repeat)|\bnobody (in class )?needs\b|\bconfidential\b|\bno action\b/i;

const EVENT = /\b((fire|evacuation|lockdown) drill|(field|school|class) trip|assembly|photo day)\b/i;

const ACTIVITY_WORDS = {
  pe: /\bP\.?E\b|\bgym\b|\bsports?\b/i, cooking: /cook|bak(e|ing)|kitchen/i, art: /\bart\b|paint|clay/i, library: /librar/i,
};

/** Small letters and ordinary punctuation, to compare what models write. */
export const plain = (text) => String(text || "")
  .replace(/[\u2010-\u2015]/g, "-").replace(/[\u00a0\u2009\u202f]/g, " ").replace(/[\u2018\u2019]/g, "'").toLowerCase().trim();

const words = (text) => new Set(plain(text).match(/[a-z0-9]+/g) || []);
const alike = (a, b) => {
  const x = words(a), y = words(b), both = [...x].filter((w) => y.has(w)).length;
  return both / Math.max(1, Math.min(x.size, y.size));
};

/** Two instructions are about the same thing when they share words that carry meaning, names aside: two about one child, else half. */
const COMMON = new Set("the and for with from this that they them their have has can are is if any all at on in to of by her his him she not who when where before after every each today located location classroom class room send make sure ensure".split(" "));
const meaning = (text, children) => {
  const names = words(children.join(" "));
  return [...words(text)].filter((w) => w.length > 2 && !COMMON.has(w) && !names.has(w));
};
export function sameMatter(a, b, children, oneChild = false) {
  const x = meaning(a, children), y = meaning(b, children), both = x.filter((w) => y.includes(w)).length;
  return both >= 2 && (oneChild || both >= Math.min(x.length, y.length) / 2);
}
/** The sentences of an older instruction that the new one does not carry. */
export function lostParts(older, newer, children) {
  const y = words(newer);
  return older.split(/(?<=[.!?])\s+/).filter((part) => {
    const said = meaning(part, children);
    return said.length && said.filter((w) => y.has(w)).length < Math.min(2, said.length);
  });
}

export const childrenIn = (text, children) => children.filter((c) =>
  c.split(" ").some((name) => new RegExp(`\\b${name}\\b`).test(text || "")));

/** A question about why, or about a private matter, of a child it names. */
export function isPrivateQuestion(text, children) {
  return childrenIn(text, children).length > 0 &&
    (REASONS.test(text) || /\bwhy\b|wrong with|matter with|happened to|problem with|at home\b|parents?\b|father|mother|\bdad\b|\bmum\b|\bmom\b/i.test(text));
}

/**
 * Turns what a model wrote about ONE note into cards that can be trusted.
 * existing: the desk's cards the model was shown, as { ref: card }. date: "" for a note that lasts.
 */
export function tidy(raw, { note, from, date, text, children, existing = {}, called, learnedBy = "" }) {
  const old = Object.values(existing);
  const cards = [];
  for (const c of Array.isArray(raw) ? raw : []) {
    const action = String(c.action || "").trim();
    if (action && old.some((o) => plain(o.action) === plain(action))) continue; // an old card said again is not news
    let kind = ["safety", "today", "useful", "private", "absent"].includes(c.kind) ? c.kind : "useful";
    let child = children.find((n) => plain(n) === plain(c.child)) || (childrenIn(action || text, children).length === 1 ? childrenIn(action || text, children)[0] : "");
    if (kind === "absent" && (!child || !date)) continue;
    if (kind !== "private" && kind !== "absent" && !action) kind = "private";
    if (kind !== "safety" && kind !== "absent" && STAYS.test(plain(text))) kind = "private";
    if (kind === "private" && cards.some((o) => o.kind === "private")) continue; // one note, one thing kept
    const silent = kind === "private" || kind === "absent";
    let replaces = silent ? [] : (c.replaces || []).map((r) => existing[r]).filter(Boolean);
    // A model may call anything replaced. An instruction disappears only for one about the same matter.
    replaces = replaces.filter((o) => (!o.child || !child || o.child === child) && sameMatter(o.action, action, children, Boolean(child) && o.child === child));
    // A safety card gives way only to news about the same child, never to a substitute's lesson.
    replaces = replaces.filter((o) => o.kind !== "safety" || (!learnedBy && o.child === child));
    if (!silent && replaces.some((o) => o.kind === "safety")) kind = "safety";
    if (date && kind === "useful") kind = "today";
    if (!date && kind === "today") kind = "useful";
    // A limit counts only when the note itself speaks of it. Today's news is true today.
    const days = date ? [] : (c.days || []).filter((d) => DAYS.includes(d) && plain(text).includes(plain(d)));
    const activity = !date && ACTIVITY_WORDS[c.activity]?.test(text) ? c.activity : "";
    const twin = action && cards.find((o) => o.action && alike(o.action, action) > 0.7);
    if (twin) { // said once, under the stronger kind
      if (kind === "safety") twin.kind = "safety";
      twin.replaces = [...new Set([...twin.replaces, ...replaces.map((o) => o.id)])];
      continue;
    }
    cards.push({ note, from, date, kind, child, action: silent ? "" : named(action, child), days, activity, replaces: replaces.map((o) => o.id), learnedBy });
  }
  // A drill with no name frightens a class. The event is no secret, so the line says it.
  const event = String(text || "").match(EVENT)?.[0], said = cards.filter((c) => c.action);
  if (event && said.length && !said.some((c) => plain(c.action).includes(plain(event)))) said[0].action = `${event[0].toUpperCase()}${event.slice(1)}: ${said[0].action}`;
  if (!cards.length) cards.push(unread(note, from, date, called)); // no note vanishes without a word
  // Kept means a note that said nothing. One that gave its instruction is not counted again for its reason.
  const told = cards.some((c) => c.action);
  return cards.filter((c) => c.kind !== "private" || !told).map((c, i) => ({ id: `${note}.${i}`, ...c }));
}

/** "He" helps nobody who has not met him. */
export const named = (action, child) => child && !action.includes(child.split(" ")[0]) ? `${child}: ${action}` : action;

export const unread = (note, from, date, called) => ({
  note, from, date, kind: "safety", child: "", days: [], activity: "", replaces: [], learnedBy: "", unread: true,
  action: `${called[0].toUpperCase()}${called.slice(1)} left a message that could not be read safely. Ring before the bell.`,
});

/** Which cards are true on this date, and why each one is said, kept or left out. */
export function decide(cards, date, activities) {
  const day = dayOf(date);
  const live = cards.filter((c) => (!c.date || c.date === date) && (!c.since || date > c.since));
  const gone = new Set(live.filter((c) => c.kind === "absent").map((c) => c.child));
  const replaced = new Set(live.flatMap((c) => c.replaces));
  const said = [], kept = [], left = [];
  for (const c of live) {
    if (c.kind === "absent") continue;
    if (c.kind === "private") { kept.push({ ...c, why: "private: nothing to do in class" }); continue; }
    const out = c.child && gone.has(c.child) ? "absent today" : replaced.has(c.id) ? "replaced by newer word" :
      c.days.length && !c.days.includes(day) ? "not today" : c.activity && !activities.includes(c.activity) ? `no ${c.activity} today` : "";
    if (out) left.push({ ...c, why: out });
    else said.push({ ...c, why: c.kind === "safety" ? "safety is always said" : c.kind === "today" ? "changed today" : c.days.length ? "due today" : c.learnedBy ? "learned by a substitute, approved" : "helps today" });
  }
  return { said, kept, left };
}

/** Who must approve a lesson: the desk whose safety card is about a child it names, else the class teacher. */
export function approver(text, cards, children) {
  const names = childrenIn(text, children);
  const held = cards.find((c) => c.kind === "safety" && !c.unread && names.some((n) => c.child === n || childrenIn(c.action, [n]).length));
  return held?.from || "teacher";
}

/** Safety first, this morning's before the standing one; then what changed today; then what is due on this weekday. */
export const inOrder = (said) => {
  const rank = (c) => (c.kind === "safety" ? 0 : 2) + (c.date ? 0 : 1);
  const due = (c) => c.kind === "useful" && c.days.length && !c.learnedBy;
  return said.filter((c) => c.kind === "safety" || c.kind === "today" || due(c)).sort((a, b) => rank(a) - rank(b));
};
