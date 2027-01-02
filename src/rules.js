// The school's rules. No model decides what a substitute teacher is told: these functions do.

export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const dayOf = (date) => DAYS[new Date(date + "T12:00:00Z").getUTCDay()];

// General words for a medical, family or legal reason. A card holding one is written again once, then held back.
export const REASONS = new RegExp(
  "allerg|anaphyl|asthma|epilep|seizure|diabet|insulin|co?eliac|gluten|adhd|autis|dyslex|anxiety|anxious|panic|depress|counsel|" +
  "therap|diagnos|syndrome|disorder|surgery|surgical|\\boperation\\b|operated on|fractur|hospital|concuss|injur|illness|\\bcourt\\b|custody|police|arrest|prison|divorc|" +
  "separated|separation|separating|shelter|homeless|foster|abus|funeral|\\bdied\\b|death|grief|griev|bereav|pregnan|" +
  "cancer|chemo|\\brehab|addict|alcohol|\\bdrunk|self-harm|suicid|evict|deport|asylum|refugee|trauma|stammer|stutter|tourette|\\bdeaf|" +
  "\\bbrace\\b|\\bspine\\b|feeding tube|catheter|stoma\\b|pacemaker|prosthe|blood thinner|eardrum|thyroid|kidney|\\bliver\\b|bladder|\\bbowel|heart (condition|problem|disease|defect)|glass eye|sickle|\\bwets\\b|incontinen|migraine|infect|in hiding|social (worker|services)|philia\\b|arthrit|mutism|eczema|transplant|\\bclinic|medicat|medical (condition|reason|need)|" +
  "probation|injunction|restraining|food (bank|parcel)|free (lunch|meal)|birth (mother|father|parent)|children's home|care home|\\bin care\\b|(support|case|key) worker|(mum|mom|mother|dad|father|parents?|brother|sister|uncle|aunt|partner) (is|are) (not|no longer) allowed|\\bbull(y|ied)", "i");

// The writer says it is not for the classroom. Only a safety card may still leave such a note.
const STAYS = /\b(do|does|don't|doesn't) (not )?need (this|to know|to do anything)|\bfor my records\b|\b(do not|don't) (discuss|repeat|share (it|this|that|with)\b)|\b(told|said|tells|says)\b[^.!?]*\bin confidence\b|\bnobody (in class )?needs\b(?! to (?!know|hear|do anything|be told))|\bconfidential\b|\bno action\b|\bnothing (for|to do for|to do in) (the )?class|\b(do not|don't) (raise|mention) (it|this)\b|\bleave the subject\b/i;

/** A note that tells somebody to do or avoid something, and was not marked as staying. It may not vanish as private. */
const ORDER = /\b(please|never|always|must|only|don't|do not|no|not|keep|let|ring|send|give|make sure|ask|sit|watch|avoid|needs? to|has to|have to|none|nothing|nobody|allerg\w*)\b/i;
// "Do not discuss it" is about the reason. It neither makes the whole note private nor is an order for the classroom.
export const staysHere = (text) => STAYS.test(plain(String(text || "").replace(new RegExp(NOT_SAID.source, "gi"), ". ")));
export const asksSomething = (text) => !staysHere(text) && ORDER.test(plain(unhushed(text)));

const EVENT = /\b((fire|evacuation|lockdown) drill|(field|school|class) trip|assembly|photo day)\b/i;

const ACTIVITY_WORDS = {
  pe: /\bP\.?E\b|\bgym\b|\bsports?\b/i, cooking: /cook|bak(e|ing)|kitchen/i, art: /\bart\b|paint|clay/i, library: /librar/i,
};

/** "Before PE" limits an instruction to PE. "The art tray" limits nothing. */
const limits = (text, act) => new RegExp(`(?:^|\\b(?:in|for|during|before|after|at|on|when|if|every|while|doing|has|have)\\b)[^.!?]{0,18}?(?:${act.source})(?! (?:tray|table|corner|box|bag|kit|room|books?|cupboard|shelf|shelves))`, "i").test(text);

/** "Her inhaler is in the top drawer. She takes two puffs before PE": where it is kept holds on every day, not only on the day of PE. */
const keptSomewhere = (note, act) => String(note).split(SENTENCE).some((p) => !act.test(p) && new RegExp(`\\b(${MEDICINE})\\b`, "i").test(p) && places(p).length > 0);

/** Where a sentence ends. "Mrs." ends none. */
export const SENTENCE = /(?<=[.!?])(?<!\b(?:Mr|Mrs|Ms|Dr|St)\.)\s+/;

/** Small letters and ordinary punctuation, to compare what models write. */
export const plain = (text) => String(text || "")
  .replace(/[\u2010-\u2015]/g, "-").replace(/[\u00a0\u2009\u202f]/g, " ").replace(/[\u2018\u2019]/g, "'").toLowerCase().trim();

const words = (text) => new Set(plain(text).match(/[a-z0-9]+/g) || []);
const alike = (a, b) => {
  const x = words(a), y = words(b), both = [...x].filter((w) => y.has(w)).length;
  return both / Math.max(1, Math.min(x.size, y.size));
};

/** Two instructions are about the same thing when they share words that carry meaning, names aside: two about one child, else half. */
const COMMON = new Set("the and for with from during this that they them their have has can are is if any all at on in to of by her his him she not who when where before after every each today located location classroom class room send make sure ensure".split(" "));
const meaning = (text, children) => {
  const names = words(children.join(" "));
  return [...words(text)].filter((w) => w.length > 2 && !COMMON.has(w) && !names.has(w));
};
export function sameMatter(a, b, children, oneChild = false) {
  const x = meaning(a, children), y = meaning(b, children), both = x.filter((w) => y.includes(w)).length;
  return both >= 2 && (oneChild || both >= Math.min(x.length, y.length) / 2);
}
/** The words two texts share, names aside, whatever their endings; numbers count. */
const roots = (t, children) => new Set([...meaning(t, children).filter((w) => !DESK_WORDS.has(w)), ...(plain(t).match(/\b\d+([:.]\d+)?\b/g) || [])].map((w) => w.slice(0, 4)));
export const shared = (a, b, children) => { const y = roots(b, children); return [...roots(a, children)].filter((w) => y.has(w)).length; };

/** A model adds advice of its own: "keep him seated" for a hurt ankle. An instruction with no word of its note is not the note's. */
export const invented = (action, known, children) => roots(action, children).size > 0 && !shared(action, known, children);

/** "The Hendersons are ill" does not make Poppy absent. The note must say it of the child, in the sentence that names them or in the next one about "he" or "she". */
const AWAY = /\b(absent|away|off|out|home|ill|sick|poorly|unwell|fever|hospital|holiday|travel\w*|abroad|trip|appointment|missing|late|tomorrow|(not|never|no longer) (be |been )?(in|here|there|coming|come|attending|at school|with us|back))\b|n't (be |been )?(in|here|coming|come|at school|with us|back)\b/i;
const HERE = /\b(back|here|in|came|comes|coming|arrived?|arrives|after all|present|returns?|returned|better)\b/i;
export function saysOf(kind, child, text, children) {
  if (!childrenIn(text, children).length) return true; // it names nobody, so nothing in it speaks against the model
  let about = false;
  return String(text).split(/(?<=[.!?;])\s+/).some((p) => {
    const names = childrenIn(p, children);
    about = names.length ? names.includes(child) : about && /^(he|she|they|his|her|their|and|but|so)\b/i.test(p);
    return about && (kind === "absent" ? AWAY : HERE).test(plain(p));
  });
}

/** "Mei claps for her" is not "clap for Mei". When a line turns the two around, the note's own words are used. */
export function turned(action, text, children) {
  for (const c of childrenIn(action, children)) {
    const first = c.split(" ")[0], m = new RegExp(`\\b${first}(?: ${c.split(" ")[1]})? ([a-z]+?)(?:e?s) for (him|her|them|[A-Z][a-z]+)\\b`).exec(text);
    if (!m || !new RegExp(`\\b${m[1]}\\w* for ${first}\\b`, "i").test(action)) continue;
    const whom = children.find((n) => n !== c && childrenIn(text.slice(0, m.index), [n]).length), own = m[0].replace(/\b(him|her|them)$/, whom ? whom.split(" ")[0] : "$1");
    return `${own}.`;
  }
  return action;
}

/** A substitute gives medicine only when the note asks for it. "She has it at breakfast" is not an order. */
const MEDICINE = "medicines?|medication|tablets?|pills?|syrup|dose|drops|antibiotics?|inhaler|injector|spray", GIVES = new RegExp(`\\b(give|administer|hand)\\b[^.!?]*\\b(${MEDICINE})\\b`, "i");
export const noDose = (action, known) => action.split(SENTENCE).map((p) => {
  if (!GIVES.test(p) || /\b(gives?|given|administer\w*|hand|use|puffs?|inject|sprays?|needs?|help)\b/i.test(known)) return p;
  return String(known).split(SENTENCE).find((s) => new RegExp(`\\b(${MEDICINE})\\b`, "i").test(s)) || "";
}).filter(Boolean).join(" ");

/** What a medicine is for gives the illness away: "her thyroid tablet" is "her tablet". So does who a stranger works for. */
const PLAIN_MEDICINE = new Set("the a an her his their any some one two three own new old other next second first last blue white red green yellow orange purple pink brown grey black small big little large morning afternoon evening daily noon lunchtime eye ear nose nasal spare empty and or with of for her".split(" "));
export const unlabelled = (action, child) => {
  const t = action.replace(new RegExp(`\\b(her|his|their|the|a|an) ((?:[a-z-]+ )?)([a-z-]+) (${MEDICINE})\\b`, "gi"), (all, whose, before, label, thing) => PLAIN_MEDICINE.has(label.toLowerCase()) ? all : `${whose} ${before}${thing}`);
  return child ? t.replace(/ from (?:the |social )?(?:council|services|city|authorit(?:y|ies))\b/gi, "") : t;
};

/** Advice inside a line: a sentence with no word of the note, words put in somebody's mouth, a roll nobody asked for. The line keeps what the note does say. "If anybody else comes" is this school's own rule. */
export function trimmed(action, known, children) {
  const parts = action.split(SENTENCE), quotes = (t) => /(^|\s)["'\u2018\u201c][A-Z]/.test(t);
  const kept = parts.filter((p) => /\banybody else\b/i.test(p) || !(invented(p, known, children) || (quotes(p) && !quotes(known)) || (/\bmark\b.*\b(present|absent|late)\b/i.test(p) && !/\bmark\b/i.test(known))));
  return kept.length && kept.length < parts.length ? kept.join(" ") : action;
}

/** News, as against one more thing that is always true. */
export const isNews = (text, date) => Boolean(date) || /\b(now|new|any ?more|no longer|chang\w*|moved|instead|used up|broken|broke|cracked|until|today|stopped|gone|used to|here again|back|again|lost|missing|stuck|ran out|run out|runs out|dead|died|cancelled|this week)\b/i.test(text);

const COUNT = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const counts = (t) => [...String(t).matchAll(/(?<![:.\d])\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+([a-z]{3,}s)\b/gi)].map((m) => ({ n: COUNT[m[1].toLowerCase()] ?? Number(m[1]), word: m[1], of: m[2].toLowerCase(), at: m.index }));
/** "Two laptops are at the repair shop. 12 out" is not "12 laptops are at the repair shop": each number stays with the thing its own sentence counts. */
export function counted(action, text, children) {
  const notes = String(text).split(SENTENCE);
  return action.split(SENTENCE).map((p) => {
    const from = notes.map((n) => [shared(n, p, children), n]).sort((a, b) => b[0] - a[0])[0];
    if (!from || from[0] < 3) return p;
    for (const c of counts(p)) {
      const told = counts(from[1]).filter((x) => x.of === c.of);
      if (told.length === 1 && told[0].n !== c.n && !counts(from[1]).some((x) => x.n === c.n) && !new RegExp(`\\b${c.n}\\b`).test(from[1])) return p.slice(0, c.at) + told[0].word + p.slice(c.at + c.word.length);
    }
    return p;
  }).join(" ");
}
/** Both lines count the same things and do not agree how many. */
export const recounted = (newer, older) => counts(newer).some((a) => counts(older).some((b) => a.of === b.of && a.n !== b.n));

/** What the note calls broken, lost or used up: a sentence that sends somebody there is wrong. */
export function broken(text) {
  const t = plain(text), where = "(?: (?:in|on|by|at|behind|under) (?:the |my |our )?[a-z]+)?";
  const things = [...t.matchAll(new RegExp(`\\b(?:the|our|my|[a-z]+'s) ((?:[a-z]+ )?[a-z]+)${where} (?:is|are|has|have) (?:broken|out of order|blocked|jammed|stuck|lost|missing|gone|dead|used up|all gone|run out|burn(?:t|ed) out|cancelled)\\b`, "g"))].map((m) => m[1]);
  for (const m of t.matchAll(/\b(?:lost|broke|tore|smashed|cracked|has broken|bit through) (?:her|his|their|my|our) ([a-z]+)\b/g)) things.push(m[1]);
  for (const m of t.matchAll(/(?:^|[.!?] )no ([a-z]+)(?: [a-z]+)? (?:today|this (?:morning|week)|any ?more)\b/g)) things.push(m[1]);
  // A broken sharpener sharpens nothing.
  for (const x of [...things]) { const verb = /\b([a-z]{6,})er$/.exec(x)?.[1]; if (verb) things.push(`${verb}(?:s|es|ing)?`); }
  return things;
}
/** What the note calls open or mended again: a line that calls it closed or broken has ended. */
export const reopened = (text) => [...plain(text).matchAll(/\b(?:the|our|my) ((?:[a-z]+ )?[a-z]+) (?:is|are|works?) (?:now )?(?:open|mended|repaired|fixed|back|working|free)?(?: ?again)?\b/g)].filter((m) => /\b(open|mended|repaired|fixed|back|working|free|again)$/.test(m[0])).map((m) => m[1]);
export const closedFor = (action, things) => things.some((x) => new RegExp(`\\b${x}\\b[^.!?]*\\b(closed|locked|shut|broken|blocked|stuck|out of order)\\b`).test(plain(action)));

/** "Ring 52 to reach me": the writer's own number. */
export function ownNumber(text) {
  const t = plain(text).replace(/\b(\d+) (?=\d)/g, "$1");
  return (/\b(?:ring|call|phone|dial|reach|get)\b[^.!?]*?\b(?:me|us)\b(?: [a-z]+){0,2} (?:on|at) (\d{2,})\b(?![:.]\d)/.exec(t) || /\b(?:ring|call|phone|dial) (\d{2,}) (?:to (?:reach|get|find)|for) (?:me|us)\b/.exec(t)
    || /\bmy (?:new )?(?:number|extension|phone|line) (?:is|has changed to) (?:now )?(\d{2,})\b/.exec(t) || /\bi have (?:a new|another|a different) (?:number|extension|phone|line)\b[^\d.!?]*(\d{2,})\b/.exec(t))?.[1] || "";
}
/** "Ring 15" says to ring nobody. The note said "ring me on 15", so the line says who answers, and a new number finds it again. */
export const whose = (action, number, called) => !number ? action : action.split(SENTENCE).map((p) => plain(p).includes(called) ? p : p.replace(new RegExp(`\\b(ring|call|phone|dial) (?:(?:on|at) )?${number}\\b(?![:.]\\d)`, "gi"), `$1 ${called} on ${number}`)).join(" ");
/** The line with the desk's new number, or "" when it does not ring that desk on another one. */
export const renumbered = (action, number, called) => {
  const again = action.replace(new RegExp(`\\b((?:ring|call|phone|dial)s? ${called}(?: [a-z]+){0,3}? (?:on|at) )(\\d{2,})\\b(?![:.]\\d)`, "gi"), `$1${number}`);
  return again === action ? "" : again;
};

/** "Choir is at 12:15 today": the thing and its new hour. An older line with that thing and one other hour gets the new one; "after lunch" is another matter. */
export function moveHour(text, older, children) {
  const m = /(?:^|[.!?] )(?:the |our )?([a-z]+) (?:is|comes|starts|begins|ends|leaves) at (\d{1,2}[:.]\d\d)\b/.exec(plain(text));
  if (!m || childrenIn(m[1], children).length || hours(older).length !== 1 || hours(older)[0] === m[2] || !new RegExp(`\\b${m[1]}\\b`).test(plain(older)) || new RegExp(`\\b(?:after|before|until|since) (?:the )?${m[1]}\\b`).test(plain(older))) return "";
  return newHour(older, m[0]);
}
/** "Badges are red this week": the older line about a yellow badge is about a red one now. */
const COLOUR = "red|blue|yellow|green|orange|purple|pink|brown|grey|gray|black|white";
export function recoloured(text, older) {
  if (!isNews(text, "")) return "";
  for (const m of plain(text).matchAll(new RegExp(`\\b([a-z]{3,}?)s? (?:is|are) (?:now )?(${COLOUR})\\b`, "g"))) {
    const again = older.replace(new RegExp(`\\b(${COLOUR}) (${m[1]}s?)\\b`, "gi"), (all, c, thing) => c.toLowerCase() === m[2] ? all : `${m[2]} ${thing}`);
    if (again !== older) return again;
  }
  return "";
}
/** They shared one, and now there is one for each. */
export const unshared = (text, older, children) => { const names = childrenIn(older, children); return names.length > 1 && /\bshares?\b/i.test(older) && /\b(second|another|own|each)\b/i.test(text) && names.every((n) => childrenIn(text, [n]).length); };
/** "He manages on his own now": the line that has another child help him has ended. */
export const onHisOwn = (text, older, children) => { const names = childrenIn(older, children); return names.length > 1 && /\b(manages?|copes?|works?|does (?:it|everything)) (?:it )?(?:on (?:his|her|their) own|alone|by (?:himself|herself))\b/i.test(text) && /\b(helps?|explains?|translates?|shows?|assists?|reads? to)\b/i.test(older) && names.every((n) => childrenIn(text, [n]).length); };
/** "Children may use it alone": the same desk said to send a grown-up, and names the same thing. */
export const aloneNow = (text, older, children) => /\bmay\b[^.!?]*\b(alone|on their own|by themselves)\b/i.test(text) && /\b(grown-?up|adult)\b/i.test(older) && !childrenIn(older, children).length && [...plain(text).matchAll(/\bthe ((?:[a-z]+ )?[a-z]+) (?:is|has|can|may|now)\b/g)].some((m) => new RegExp(`\\b${m[1]}\\b`).test(plain(older)));
/** "Sofie tidies the book corner instead": what one child did, another does now. */
export function takesOver(newer, older, text, date, children) {
  const a = childrenIn(newer, children), b = childrenIn(older, children), x = meaning(newer, children), first = older.split(SENTENCE)[0], y = meaning(first, children).filter((w) => !["every", "morning", "day"].includes(w));
  return a.length === 1 && b.length === 1 && a[0] !== b[0] && isNews(text, date) && y.length > 1 && shared(newer, first, children) >= Math.max(2, 0.75 * y.length) && !/\b(also|too|as well|both)\b/i.test(text);
}
/** An allergy is a reason, and what sets it off is something to keep away. */
export const keepAway = (part, children) => { const m = /\ballergic to ([^.,;!?]+)/i.exec(part), [child, other] = childrenIn(part, children); return m && child && !other ? `Keep ${m[1].trim()} away from ${child.split(" ")[0]}.` : ""; };
/** "She can do everything like the others": what she may not do has ended. */
export const allClear = (text) => /\b(?:can|may) (?:do|join in|take part in|play) everything\b|\b(?:no longer|does not|doesn't) needs? (?:any )?(?:care|watching|help)\b/i.test(plain(text));
/** News that says another thing of a child need not end every line about them. They must share a word, or both say where the child is. */
const WHERE = /\b(stays?|leaves?|collect\w*|picks?|picked|home|fetch\w*|away|late|arrives?|appointment|taxi|bus|train|absent)\b/i;
export const meets = (news, older, children) => shared(news, older, children) > 0 || (WHERE.test(news) && WHERE.test(older));

/** "Instead of writing the date" when the note never said instead: a model's guess about what it ends. */
export const noGuess = (action, text) => /\b(instead|rather|not|no)\b|n't\b/i.test(text) ? action : action.replace(/,?\s+(?:instead of|rather than) [^.,;]+/gi, "");

/** A piece that came along from the old line while what it belonged to did not: "One pinch" of fish food, beside the plants. */
export const orphaned = (action, olds, children) => action.split(SENTENCE).filter((p, i, all) => all.length < 2 || !olds.some((o) => {
  const parts = o.split(SENTENCE), at = parts.findIndex((x) => plain(x) === plain(p));
  return at > 0 && !ORDER.test(plain(p)) && !/\b(?:is|are|has|have|may|can)\b/i.test(p) && !all.some((x) => x !== p && shared(x, parts[at - 1], children));
})).join(" ");

/** The desk speaks of itself only when its note did. "The office has a new lock for it" stood for the side door. */
export const notOurs = (action, text, called) => action.split(SENTENCE).filter((p, i, all) => all.length < 2 || !plain(p).startsWith(`${called} has `) || /\b(i|me|my|we|us|our)\b/i.test(text) || plain(text).includes(called)).join(" ");

/** Both speak of the same thing and give it another hour. */
const hours = (t) => [...new Set(plain(t).match(/\b\d{1,2}[:.]\d\d\b/g) || [])];
export const retimed = (newer, older, children) => hours(newer).length === 1 && hours(older).length === 1 && hours(newer)[0] !== hours(older)[0] && shared(newer, older, children) > 0;
export const newHour = (older, newer) => older.replace(/\b\d{1,2}[:.]\d\d\b/g, hours(newer)[0]);

/** The sentences of an older instruction that the new one does not carry. */
export function lostParts(older, newer, children) {
  const y = words(newer);
  return older.split(SENTENCE).flatMap((p) => p.split(/(?<=,)\s+(?=(?:but |and )?never\b)/)).filter((part) => {
    const said = meaning(part, children);
    return said.length && said.filter((w) => y.has(w)).length < Math.min(2, said.length);
  });
}

const ALONG = /\bwherever\b|\beverywhere\b|\b(?:goes?|comes?|take|takes|bring|brings|along) (?:\S+ ){0,3}?with (?:you|the class|the children|them|(?:him|her)(?! (?!to |when|where|if |on |at |for |and |every)\w))\b/;
/** Orders in a note that no card carries at all: none of their words arrived, whatever the ending. */
const TAKEN = /\b(?:goes|go|leaves?|collected|fetched|picked up)\b[^.,;!?]*?\b(?:with|by) (?:[a-z]+ ){0,3}?(?:(?:Mr|Mrs|Ms|Miss|Dr)\.? )?([A-Z][a-z]+)/g;
const handedTo = (part) => [...part.matchAll(TAKEN)].filter((m) => !/\b(not|never|no|n't)\b/i.test(part.slice(0, m.index) + m[0])).map((m) => m[1]);
export function untold(whole, said, children) {
  if (staysHere(whole)) return [];
  const text = unhushed(whole);
  const root = (w) => w.slice(0, 4), y = new Set([...words(said)].map(root));
  return text.split(/(?<=[.!?;])\s+|,?\s+and\s+(?=(?:it|they)\s+(?:goes?|comes?|stays?)\b)|,?\s+and\s+(?=(?:he |she |they )?(?:must|never|always|should|do not|does not|don't|doesn't|needs?|has to|have to)\b)/i).filter((part) => {
    if (ALONG.test(plain(part))) return !ALONG.test(plain(said)); // what must go with the class is worth nothing left behind
    if (handedTo(part).some((name) => !said.includes(name))) return true; // who takes a child home is never left out
    const let_ = /\blet (?:her|him|them) ([a-z]+)/.exec(plain(part)); // "let her sit" is an order of one small word
    if (let_ && !new RegExp(`\\b${let_[1]}`).test(plain(said))) return true;
    const asked = ORDER.test(plain(part)) ? meaning(part, children).filter((w) => !ORDER.test(w) && w !== "about") : [];
    return asked.length && !asked.some((w) => y.has(root(w)));
  });
}

const takes = (action, child) => {
  const who = `(?:him|them|her(?= (?:at|today|from|on|every|instead|home|herself|himself|up)\\b| ?[.,;]|$)|${child.split(" ")[0].toLowerCase()}\\b)`;
  return new RegExp(`\\b(?:collects?|fetch(?:es)?|picks?(?: up)?|picking(?: up)?|takes?) (?:only )?${who}(?! (?:to|for)\\b)(?!'s)|\\bcollected by\\b|\\b(?:goes?|walks?) home (?:with|alone)\\b`).test(plain(action)) && !/\btakes? (?:him|her|them|[a-z]+) (?!home\b)/.test(plain(action));
};
/** Names that are also words count only with a capital letter; a hurried hand writes the others small. */
const ALSO_WORDS = new Set("will may mark grace rose hope art bill faith joy ivy frost hart cole pike brown green white black young long short day".split(" "));
export const childrenIn = (text, children) => children.filter((c) =>
  c.split(" ").some((name) => new RegExp(`\\b${name}\\b`, ALSO_WORDS.has(name.toLowerCase()) ? "" : "i").test(text || "")));

/** A question about why, or about a private matter, of a child it names. */
export function isPrivateQuestion(text, children) {
  return childrenIn(text, children).length > 0 &&
    (REASONS.test(text) || /\bwhy\b|wrong with|matter with|happened to|problem with|at home\b|parents?\b|father|mother|famil|\bdad\b|\bmum\b|\bmom\b|medical|condition|medicine|\bsick\b|\bill\b|\bsecret/i.test(text));
}

/**
 * Turns what a model wrote about ONE note into cards that can be trusted.
 * existing: the desk's cards the model was shown, as { ref: card }. date: "" for a note that lasts.
 */
export function tidy(raw, { note, from, date, text, children, existing = {}, called, learnedBy = "" }) {
  const old = Object.values(existing);
  const cards = [];
  let same = null;
  for (const c of Array.isArray(raw) ? raw : []) {
    const action = noGuess(String(c.action || "").trim(), text);
    // An old card said again is not news, and neither is one in new words about another child than the note names.
    const held = action && old.find((o) => plain(o.action) === plain(action));
    if (held) { if (!held.child || childrenIn(text, [held.child]).length) same ??= held; continue; }
    if (action && old.some((o) => (o.child && childrenIn(text, children).length && !childrenIn(text, [o.child]).length && alike(o.action, action) > 0.7))) continue;
    let kind = ["safety", "today", "useful", "private", "absent", "back"].includes(c.kind) ? c.kind : "useful";
    let child = children.find((n) => plain(n) === plain(c.child)) || (childrenIn(action || text, children).length === 1 ? childrenIn(action || text, children)[0] : "");
    // "Liya will translate for him": for whom, if the line names no child and the note names one?
    if (!child && action && !childrenIn(action, children).length && childrenIn(text, children).length === 1 && /\b(he|she|him|her|his)\b/i.test(action)) child = childrenIn(text, children)[0];
    const roll = kind === "absent" || kind === "back"; // who is here today
    if (roll && (!child || !date || !saysOf(kind, child, text, children))) continue;
    if (kind !== "private" && !roll && !action) kind = "private";
    if (kind !== "safety" && !roll && staysHere(text)) kind = "private";
    if (kind === "private" && cards.some((o) => o.kind === "private")) continue; // one note, one thing kept
    const silent = kind === "private" || roll;
    let replaces = silent ? [] : (c.replaces || []).map((r) => existing[r]).filter(Boolean);
    // A model may call anything replaced. An instruction disappears only for one about the same matter.
    replaces = replaces.filter((o) => (!o.child || !child || o.child === child) && sameMatter(o.action, action, children, Boolean(child) && o.child === child));
    // A safety card gives way only to news about the same child, never to a substitute's lesson.
    replaces = replaces.filter((o) => o.kind !== "safety" || (!learnedBy && o.child === child));
    if (!silent && replaces.some((o) => o.kind === "safety")) kind = "safety";
    if (!learnedBy && child && kind !== "safety" && !silent && takes(action, child)) kind = "safety"; // with whom a child leaves is never a detail
    if (date && kind === "useful") kind = "today";
    if (!date && kind === "today") kind = "useful";
    // A limit counts only when the note itself speaks of it. Today's news is true today.
    const days = date ? [] : (c.days || []).filter((d) => DAYS.includes(d) && plain(text).includes(plain(d)));
    const activity = !date && ACTIVITY_WORDS[c.activity] && limits(text, ACTIVITY_WORDS[c.activity]) && !(kind === "safety" && keptSomewhere(text, ACTIVITY_WORDS[c.activity])) ? c.activity : "";
    const twin = action && cards.find((o) => o.action && alike(o.action, action) > 0.7);
    if (twin) { // said once, under the stronger kind
      if (kind === "safety") twin.kind = "safety";
      twin.replaces = [...new Set([...twin.replaces, ...replaces.map((o) => o.id)])];
      continue;
    }
    const before = replaces.map((o) => o.action).join(" ");
    cards.push({ note, from, date, kind, child, action: silent ? "" : unlabelled(named(bothNames(onlyNewPlace(newPlace(writer(noDose(turned(action, text, children), `${text} ${before}`), called), before), before, text, children), text, children), child), child), days, activity, replaces: replaces.map((o) => o.id), learnedBy });
  }
  // A drill with no name frightens a class. The event is no secret, so the line says it.
  const event = String(text || "").match(EVENT)?.[0], said = cards.filter((c) => c.action);
  if (event && said.length && !said.some((c) => plain(c.action).includes(plain(event)))) said[0].action = `${event[0].toUpperCase()}${event.slice(1)}: ${said[0].action}`;
  // "He goes there as always": what was said before is said again, and that is an answer.
  if (!cards.length && same) cards.push({ note, from, date, kind: same.kind, child: same.child, action: same.action, days: date ? [] : same.days, activity: same.activity, replaces: [same.id], learnedBy });
  if (!cards.length) cards.push(unread(note, from, date, called)); // no note vanishes without a word
  // Kept means a note that said nothing. One that gave its instruction is not counted again for its reason.
  const told = cards.some((c) => c.action);
  return cards.filter((c) => c.kind !== "private" || !told).map((c, i) => ({ id: `${note}.${i}`, ...c }));
}

/** A thing that moved has one place on the sheet. Two places in one line are read wrong in a hurry. */
export const newPlace = (action, before) => action.replace(/,?\s+(?:and |but )?(?:(?:not|no longer|instead of|rather than) (?:(?:in|on|at|from|inside) ([^.,;]+)|(\d+(?:[:.]\d+)?))|(?:instead of|rather than) ((?:the|his|her|their) [^.,;]+))(?=[.,;]|$)|,?\s+(?:they |it |which )?(?:was |were |has been |have been )?moved from ([^.,;]+)(?=[.,;]|$)/gi,
  (all, one, number, thing, two, at, whole, place = one || number || thing || two) => (new RegExp(`\\b${place.trim().split(/\s+/).pop().replace(/[^\w:.-]/g, "").replace(/[.]/g, "\\.")}\\b`, "i").test(before) ? "" : all));

/** A whole sentence about the place a thing has left goes too, once the line names the new one. A sentence that orders something is never dropped. */
const places = (t) => [...plain(t).matchAll(/\b(?:in|on|inside|behind|under|from) (?:the |his |her |their |a |an )?((?:[\w']+ )?[\w']+)/g)].map((m) => m[1]);
/** The note names a place of its own. */
export const placed = (t) => places(t).length > 0;
export function onlyNewPlace(action, before, note, children) {
  if (!before || !/\b(instead|now|moved|moves|no longer|changed|gone)\b/i.test(note)) return action;
  const fresh = places(note), moved = before.split(SENTENCE).filter((p) => meaning(p, children).some((w) => words(note).has(w))).join(" "), stale = places(moved).filter((p) => !fresh.includes(p)), parts = action.split(SENTENCE);
  const names = (part, list) => list.some((p) => plain(part).includes(p));
  if (!parts.some((p) => names(p, fresh))) return action;
  return parts.filter((p) => !/\b(stays?|remains?|is left) behind\b/i.test(p) || names(p, fresh)).filter((p) => names(p, fresh) || !names(p, stale) || /\b(no|not|never|must|only|if|don't|keep|always)\b/i.test(plain(p))).join(" ");
}

/** "Eli and Gus" is two children. A line that keeps only the first gives the second one back. */
export function bothNames(action, text, children) {
  for (const a of children) for (const b of children) {
    const [x, y] = [a.split(" ")[0], b.split(" ")[0]];
    if (a !== b && action.includes(x) && !action.includes(y) && new RegExp(`\\b${x}(?: ${a.split(" ")[1]})? and ${y}\\b`, "i").test(text)) action = action.replace(new RegExp(`\\b(?:${a}|${x})\\b`), `${x} and ${y}`).replace(new RegExp(`\\b(and ${y}(?: ${b.split(" ")[1]})?) (stay|go|leave|sit|come|work|help|wait|walk|play)(?:e?s)\\b`), "$1 $2");
  }
  return action;
}

/** Might this note change that older instruction? They share a word that carries meaning, or a number. A model says whether it does. */
const DESK_WORDS = new Set("nurse teacher office ring call them does did will not off our out new now goes come comes coming take takes gets give gives make makes".split(" "));
const NEW_NUMBER = /\b(number|extension|phone|line)\b/i, CALLS = /\b(call|ring|phone|dial)\b[^.!?]*?\b\d+\b/i;
export function touches(text, action, children, sameDesk = false) {
  // "I have a new number, 26" does not say which one it was. Every line of that desk that says whom to ring is looked at.
  if (sameDesk && NEW_NUMBER.test(text) && /\d/.test(text) && CALLS.test(action)) return true;
  const root = (w) => w.slice(0, 5), of = (t) => [...meaning(t, children).filter((w) => !DESK_WORDS.has(w)), ...(plain(t).match(/\b\d+([:.]\d+)?\b/g) || []), ...childrenIn(t, children)].map(root);
  const y = new Set(of(action));
  return of(text).some((w) => y.has(w));
}

/** It moved, and it still goes along with the class. */
export const along = (action, before) => ALONG.test(plain(before)) && !ALONG.test(plain(action)) ? `${action} Take it along wherever the class goes.` : action;

/** The new line says where a thing is, and an older line about the same child keeps that thing somewhere else. */
export function moved(note, action, older, children) {
  if (/^keep [^.!?]* away from [^.!?]*\.?$/i.test(older)) return null; // "away from Anouk" is no place a thing is kept
  if (!/\b(instead|now|moved|moves|no longer|changed|today|from now on)\b/i.test(note) || !/\b(is|are|lives?|kept|keep|stays?)\b[^.!?]*\b(in|on|inside|behind|under)\b/i.test(action)) return null;
  const fresh = places(action), placeWords = new Set([...fresh, ...places(older)].flatMap((p) => p.split(" "))), y = words(older);
  const things = meaning(action, children).filter((w) => y.has(w) && !placeWords.has(w) && !DESK_WORDS.has(w));
  if (!fresh.length || !things.length) return null;
  // "The red bag with his injector": the bag is an old place as well.
  const holders = things.flatMap((w) => [...plain(older).matchAll(new RegExp(`\\b((?:[\\w']+ )?[\\w']+) with (?:[\\w']+ ){0,4}?${w}\\b`, "g"))].map((m) => m[1].replace(/^(the|his|her|their|a) /, "")));
  const stale = [...new Set([...older.split(SENTENCE).filter((p) => things.some((w) => words(p).has(w))).flatMap(places), ...holders])].filter((p) => !fresh.some((f) => f.includes(p) || p.includes(f)));
  return stale.length ? { fresh, stale } : null;
}
const has = (text, place) => plain(text).includes(place);
export const settled = (action, { fresh, stale }) => has(action, fresh[0]) && !stale.some((p) => has(action, p));
/** No model wrote it right: what does not name the old place stays, and the new line says where the thing is. */
export function putRight(older, action, { stale }) {
  const kept = older.split(SENTENCE).map((p) => {
    if (!stale.some((s) => has(p, s))) return p;
    if (!/\b(give|use|puffs?|spray|inject|before|after|every|if)\b/i.test(p)) return "";
    const rest = p.replace(/\s+(?:from|in|on|inside|behind|under) (?:the|his|her|their|a) [^.,;]+/gi, "");
    return stale.some((s) => has(rest, s)) ? "" : rest;
  }).filter(Boolean);
  return along([...kept, action].join(" "), older);
}

/** "Me" is nobody to the reader. */
export const writer = (action, called) => action.replace(/\bmy\b/gi, `${called}'s`).replace(/\bme\b/gi, called)
  .replace(/(^|[.!?]\s+)?\bI (?=(?:[a-z]+ed|will|can|may|must|put|left|made|brought)\b)/g, (m, start, at) => at && start === undefined ? `${called} ` : `${start || ""}${called[0].toUpperCase()}${called.slice(1)} `);

/** "She stays in with me" is not "with you": me is the one who wrote. */
export const withMe = (action, text, called) => /\b(with|to|by|beside) me\b/i.test(text) && !/\byou\b/i.test(text) ? action.replace(/\bwith you\b/gi, `with ${called}`) : action;
/** A first name of this class carries its own surname, never one a model made up. */
export const rightNames = (action, text, children) => children.reduce((t, c) => {
  const [first, last] = c.split(" ");
  return !last || children.filter((n) => n.split(" ")[0] === first).length > 1 ? t : t.replace(new RegExp(`\\b${first} ([A-Z][a-z]+)\\b`, "g"), (all, name) => (name === last || new RegExp(`\\b${name}\\b`).test(text) || DAYS.includes(name) ? all : c));
}, action);
/** A sentence that gives a child something to do, when no card names that child. */
export const unnamed = (text, said, children) => staysHere(text) ? [] : String(text).split(SENTENCE).filter((p) => { const names = childrenIn(p, children); return names.length === 1 && !REASONS.test(p) && !childrenIn(said, names).length && new RegExp(`^${names[0].split(" ")[0]}(?: ${names[0].split(" ")[1]})? [a-z]+s\\b(?! (?:ill|away|off|absent|late|not)\\b)`).test(p); });

/**
 * What a substitute learned is short and in plain words, and a desk reads it before anybody else does. When a model loses it, or loses who it is about,
 * the substitute's own words are the line. Not when they hold a reason, speak of themselves, or only tell what happened.
 */
export const ownLesson = (text, actions, children) => {
  const said = actions.join(" "), names = childrenIn(text, children);
  return text.length <= 200 && !REASONS.test(text) && !staysHere(text) && !/\b(i|me|my|we|us|our)\b/i.test(text) && /\b(when|if|works?|helps?|better|faster|easier|quieter|calmer|best)\b/i.test(text)
    && (!said.trim() || names.some((n) => !childrenIn(said, [n]).length));
};

/** "He" helps nobody who has not met him. */
export const named = (action, child) => child && !action.includes(child.split(" ")[0]) ? `${child}: ${action}` : action;

/** A thing that goes along with the class has a place, but it is not there "at all times". Only words the note itself did not say are taken out. */
export const notPinned = (action, note) => !ALONG.test(plain(note)) ? action : action.split(SENTENCE).map((p) =>
  !places(p).length || ALONG.test(plain(p)) ? p : p.replace(/,?\s+(at all times|all the time|permanently)\b/gi, (m, w) => (plain(note).includes(w.toLowerCase()) ? m : ""))).join(" ");

/** Models like to write in Markdown; a person would read the stars. Every text in an answer is made plain. */
export const bare = (x) => typeof x === "string" ? x.replace(/(\*\*|__|`)(?=\S)([^*`]*?\S)\1/g, "$2") : Array.isArray(x) ? x.map(bare) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, bare(v)])) : x;

/** A card says each sentence once, however many hands put it together. */
export const once = (action) => {
  const seen = new Set();
  return action.split(SENTENCE).filter((p) => !seen.has(plain(p)) && seen.add(plain(p))).join(" ");
};

export const unread = (note, from, date, called) => ({
  note, from, date, kind: "safety", child: "", days: [], activity: "", replaces: [], learnedBy: "", unread: true,
  action: `${called[0].toUpperCase()}${called.slice(1)} left a message that could not be read safely. Ring before the bell.`,
});

export const silentDesk = (from, date, called) => ({
  ...unread(`${from}-silent`, from, date, called), id: `${from}-silent`, why: "this desk did not answer", memory: "",
  action: `${called[0].toUpperCase()}${called.slice(1)} could not be reached just now. Ring before the bell.`,
});

/** "Do not talk about her shoulder" tells the reader there is something about her shoulder. */
const NOT_SAID = /[,;]?\s*(?:\b(?:and|but|so|please)\s+)*(?:\b(?:do not|don't|does not want|doesn't want|never|avoid|nobody (?:should|may)|no one (?:should|may))\b[^.!?;]*?\b(?:discuss(?:ing|ed)?|mention(?:ing|ed)?|(?:talk|speak)(?:ing|ed)? (?:[a-z]+ ){0,3}?about|bring(?:ing)? (?:[a-z]+ ){0,3}?up|comment(?:ing)? on|(?:tell|say|explain)\b[^.!?;]*?\bwhy)\b|\b(?:nobody|no one|others?)\b[^.!?;]*?\bneeds? to know\b|\bkeep (?:it|this|that) (?:private|quiet|secret|confidential|between)\b)([^.!?;]*)[.!?;]?/i;
export const hushed = (action) => NOT_SAID.test(plain(action));
/** The same line without it. What else the sentence orders stays; a line that said nothing more is empty. */
export const unhushed = (action) => action.split(/(?<=[.!?;])\s+/).map((p) => {
  const m = NOT_SAID.exec(p.replace(/[\u2018\u2019]/g, "'"));
  if (!m) return p;
  const front = p.slice(0, m.index).trim(), next = /\b(?:and|but|then|just)\s+((?:ring|call|send|tell|ask|pass|keep|let|stay|give|take|go)\b.*)$/i.exec(m[1])?.[1];
  return [/^(if|when|should|whenever|for|with|about|as|since)\b[^,]*$/i.test(front) || front.split(/\s+/).length < 3 ? "" : `${front}.`, next ? `${next[0].toUpperCase()}${next.slice(1)}.` : ""].filter(Boolean).join(" ");
}).filter(Boolean).join(" ");

/** "If anybody else comes for Lily" is a model's own idea when the note says nothing of who collects her. */
const COLLECT = /collect|pick(s|ed|ing)?[ -]?up|fetch|allowed|custody|court|\bcomes?\b|goes? home|hand(s|ed)? over|leaves? (with|only)|near (him|her|them)|taken? (home|away)/i;
export const unasked = (action, note) => COLLECT.test(note) ? action : action.split(SENTENCE).filter((p) => !/\banybody else comes\b/i.test(p)).join(" ");

/** A number to ring that nobody at the school wrote is a model's guess. known: the note and what the desk said before. */
const RING = /\b(call|ring|phone|dial)(s|ing)?\b([^.!?;]*?)(?<![\d:.])\b(\d[\d ]*\d)\b(?![:.]\d| ?(?:am|pm|minutes?|times?|seconds?|children)\b)/gi;
export const guessed = (action, known, called) => action.replace(RING, (all, verb, s = "", between, number) => {
  const bare = (t) => t.replace(/\D+/g, "");
  if ((String(known).match(/\d[\d ]*\d/g) || []).some((n) => bare(n) === bare(number)) || /\b(at|by|before|after|page|room)\s*$/i.test(between)) return all;
  const whom = between.replace(/\s*\b(on|at|extension|ext|number|line|using|via)\b\s*$/i, "").replace(/\s*\b(on|at)\s*$/i, "").trim();
  return `${verb}${s} ${whom || (/ambulance|emergency services|paramedic/i.test(known) ? "an ambulance" : called)}`;
});

/** News makes an instruction disappear only when it says something is over, elsewhere or otherwise. Two notes about one green sheet are both true. */
const ENDS = /\b(no|not|never|nobody|none|cancel\w*|off|broken|broke|closed|away|gone|instead|stop\w*|finish\w*|over|lost|missing|moved?|chang\w*|new|now|without|absent|skip\w*|longer|out of|left|until|only)\b|n't\b/i;
export const ends = (news) => ENDS.test(plain(news));

/** Which cards are true on this date, and why each one is said, kept or left out. */
export function decide(cards, date, activities) {
  const day = dayOf(date);
  const live = cards.filter((c) => (!c.date || c.date === date) && (!c.since || date > c.since));
  const gone = new Set(); // the last word on a child counts
  for (const c of [...live].sort((a, b) => String(a.at || "").localeCompare(String(b.at || "")))) if (c.kind === "absent") gone.add(c.child); else if (c.kind === "back") gone.delete(c.child);
  const replaced = new Set(live.flatMap((c) => c.replaces));
  const said = [], kept = [], left = [];
  for (const c of live) {
    if (c.kind === "absent" || c.kind === "back") continue;
    if (c.kind === "private") { kept.push({ ...c, why: "private: nothing to do in class" }); continue; }
    const out = c.child && gone.has(c.child) ? "absent today" : replaced.has(c.id) ? "replaced by newer word" :
      c.days.length && !c.days.includes(day) ? "not today" : c.activity && !activities.includes(c.activity) ? `no ${c.activity} today` : "";
    if (out) left.push({ ...c, why: out });
    else said.push({ ...c, why: c.kind === "safety" ? "safety is always said" : c.kind === "today" ? "changed today" : c.days.length ? "due today" : c.learnedBy ? "learned by a substitute, approved" : "helps today" });
  }
  // One call to a desk is enough, however many of its notes could not be read.
  for (const c of said.filter((x, i) => x.unread && said.findIndex((y) => y.unread && y.from === x.from) < i)) { said.splice(said.indexOf(c), 1); left.push({ ...c, why: "said once for this desk" }); }
  // One child, one desk, the same words inside a fuller line: said once.
  const inside = (a, b) => {
    const x = meaning(a.action, []), y = words(b.action), numbers = (t) => plain(t).match(/\b\d+([:.]\d+)?\b/g) || [], there = new Set(numbers(b.action));
    if (!numbers(a.action).every((n) => there.has(n))) return false; // a time or a number is never lost
    if (ALONG.test(plain(a.action)) && !ALONG.test(plain(b.action))) return false; // nor that a thing goes where the class goes
    if (places(a.action).some((p) => !words(p).size || [...words(p)].some((w) => !y.has(w)))) return false; // nor where a thing is
    if (x.length && x.filter((w) => y.has(w)).length / x.length >= 0.8) return true;
    // Two cards of one note, one of them an older line put right: most of the words will do, but every number and every "not" must be there.
    const p = roots(a.action, [a.child]), hard = (t) => plain(t).match(/\b(\d+([:.]\d+)?|no|not|never|only|nobody)\b|n't\b/g) || [], kept = new Set(hard(b.action));
    return a.note === b.note && p.size > 1 && shared(a.action, b.action, [a.child]) / p.size >= 0.65 && hard(a.action).every((w) => kept.has(w));
  };
  for (const c of [...said]) {
    const fuller = c.child && said.find((d) => d !== c && d.child === c.child && d.from === c.from && (d.kind === "safety" || c.kind !== "safety") && d.action.length >= c.action.length && inside(c, d));
    if (fuller) { said.splice(said.indexOf(c), 1); left.push({ ...c, why: "said in a fuller line" }); }
  }
  return { said, kept, left, away: [...gone] };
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

const APART = new Set("may now can partner partners pair pairs allow allowed please again always talk sit sits sitting let next near beside together apart separate separated seat seated seats table tables does do not don't never each other keep".split(" "));
/** The two children a line is about when it says nothing but how they sit. */
export const pairOf = (action, children) => { const names = childrenIn(action, children); return names.length > 1 && meaning(action, children).every((w) => APART.has(w)) ? names.join() : ""; };
/** One line keeps two children apart and the other lets them sit together, or the other way round. Each may say something else beside it. */
export function turnedPair(newer, older, children) {
  const of = (action) => action.split(SENTENCE).map((p) => p.split(/,|\b(?:as|because|since|when|so that)\b/)[0]).map((p) => [pairOf(p, children), /\b(not|never|apart|separate)\b|n't\b/i.test(plain(p))]).filter(([names]) => names);
  return of(newer).some(([names, apart]) => of(older).some(([n, a]) => n === names && a !== apart));
}
/**
 * A sheet says each thing once. cards: in the order they will be read; the first to say it keeps it.
 * Taken out: a sentence about one child that an earlier line already says word for word, and a second card of the same note that only keeps the same two children apart again.
 */
export function sayOnce(cards, children) {
  const said = new Set(), pairs = new Set(), out = [];
  for (const c of cards) {
    if (c.unread || !c.action) { out.push(c); continue; }
    const names = pairOf(c.action, children), pair = names && /\b(not|never|apart|separate)\b|n't\b/i.test(plain(c.action)) ? `${c.note}|${names}` : "";
    if (pair && pairs.has(pair)) continue;
    if (pair) pairs.add(pair);
    const parts = c.action.split(SENTENCE), left = parts.filter((p) => !said.has(`${c.child}|${plain(p)}`));
    for (const p of parts) said.add(`${c.child}|${plain(p)}`);
    if (left.length) out.push(left.length === parts.length ? c : { ...c, action: left.join(" ") });
  }
  return out;
}
