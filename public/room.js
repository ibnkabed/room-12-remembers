const $ = (id) => document.getElementById(id), main = $("main");
let space = new URLSearchParams(location.search).get("space") || "main";
/** On the public site every visitor has a copy of the class. Its name is a secret that stays on this device. */
const newCopy = () => { const name = "v" + [...crypto.getRandomValues(new Uint8Array(14))].map((b) => b.toString(16).padStart(2, "0")).join(""); try { localStorage.setItem("room12-copy", name); } catch { /* this visit only */ } return name; };
const myCopy = () => { try { return localStorage.getItem("room12-copy") || newCopy(); } catch { return newCopy(); } };
let room, date, seat = "sub", turn = 0, fields = 0;

/** Text only ever goes in as text. */
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k in e && k !== "list" ? (e[k] = v) : e.setAttribute(k, v);
  e.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  return e;
}
async function api(path, body) {
  const [p, q = ""] = path.split("?");
  const r = await fetch(`/api/${p}?space=${space}&date=${date || ""}&${q}`.replace("&date=&", "&"), body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date, ...body }) });
  const out = await r.json().catch(() => ({ error: "Room 12 did not answer. Try again." }));
  if (!r.ok) throw new Error(out.error);
  return out;
}
const list = (names) => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
const pretty = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** A reason and an instruction in one breath, for a visitor who wants to see what leaves the desk. Change a word and try again. */
const EXAMPLES = {
  nurse: "Hannah Bright had an operation on her shoulder and her family does not want it talked about. She needs help with her coat, and no climbing at recess.",
  teacher: "Hannah Bright cries when she reads aloud since her parents split up. Let her read with a partner, never alone in front of the class.",
  office: "Hannah Bright's family lost their flat and they sleep at her aunt's. Only her aunt Rosa picks her up, at the side door.",
};

/** A box to write in. send returns what to show under it. */
function box({ label, hint, button, every, example, send }) {
  const field = el("textarea", { id: `f${++fields}`, maxLength: 600, required: true, placeholder: hint || "" });
  const always = every && el("input", { type: "checkbox" });
  const go = el("button", { className: "go", textContent: button }), out = el("div", { role: "status" });
  const form = el("form", {}, el("label", { htmlFor: field.id, textContent: label }), field, el("div", { className: "row" }, go, every && el("label", {}, always, every), example && el("button", { type: "button", className: "quiet", textContent: "Try a note with a secret in it", onclick: () => { field.value = example; if (always) always.checked = true; field.focus(); } })), out);
  form.onsubmit = async (e) => {
    e.preventDefault();
    const was = go.textContent;
    go.disabled = true; go.textContent = "One moment"; out.replaceChildren();
    try { out.replaceChildren(await send(field.value, Boolean(always?.checked)) || ""); field.value = ""; }
    catch (x) { out.replaceChildren(el("p", { className: "trouble", textContent: x.message })); }
    go.disabled = false; go.textContent = was;
  };
  return form;
}

async function why({ n, id }) {
  const box = $("why"), close = el("button", { textContent: "Close", onclick: () => box.close() });
  box.replaceChildren(el("p", { textContent: "Reading the trace" }), close);
  box.showModal();
  try {
    const w = await api(`why?line=${n}&card=${id}`);
    box.replaceChildren(el("h2", { textContent: "Why was I told this?" }), el("dl", {},
      el("dt", { textContent: "Who said it" }), el("dd", { textContent: w.learnedBy ? `${w.learnedBy}, approved by ${w.name}` : `${w.name}, ${w.called}` }),
      el("dt", { textContent: "The rule" }), el("dd", { textContent: w.why[0].toUpperCase() + w.why.slice(1) }),
      w.replaced ? [el("dt", { textContent: "Changed" }), el("dd", { textContent: "It takes the place of an older instruction." })] : null,
      w.written ? [el("dt", { textContent: "Written" }), el("dd", { textContent: new Date(w.written).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) })] : null,
      el("dt", { textContent: "The reason" }), el("dd", { textContent: `If there is one, it stays with ${w.called}.` })),
      el("h3", { textContent: "Where Meko keeps this" }), el("p", { className: "soft", textContent: w.trace.live ? "This answer was read from the decision trace just now, not from the page." : "Meko did not show this turn just now, so this is the copy of the trace kept beside it." }), el("dl", {},
      w.trace.conversation ? [el("dt", { textContent: "Conversation" }), el("dd", {}, el("code", { textContent: w.trace.conversation }))] : null,
      w.trace.message ? [el("dt", { textContent: "Turn" }), el("dd", {}, el("code", { textContent: w.trace.message }))] : null,
      w.trace.memory ? [el("dt", { textContent: "Memory" }), el("dd", {}, el("code", { textContent: w.trace.memory }))] : null), close);
  } catch (x) { box.replaceChildren(el("p", { className: "trouble", textContent: x.message }), close); }
}

const lines = (rows, known) => el("ol", {}, rows.map((l) => el("li", {}, el("b", { textContent: l.n }),
  el("button", { onclick: () => why(l), title: "Why was I told this?" }, known && !known.has(l.id) ? el("mark", { textContent: "New" }) : null, l.text,
    el("small", {}, l.learnedBy ? `from ${l.learnedBy}` : `from ${room.desks[l.from].called}`, el("i", { textContent: "Why?" }))))));

/** The last sheet stays on this device, so a silent school memory never leaves a teacher with nothing. */
const shelf = (day) => `room12-${space}-${day}`;
const saved = (day) => { try { return JSON.parse(localStorage.getItem(shelf(day))); } catch { return null; } };
const save = (day, s) => { try { localStorage.setItem(shelf(day), JSON.stringify(s)); } catch { /* a private window keeps nothing */ } };
const clock = (t) => new Date(t).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" });

function paper(s, { known, old } = {}) {
  const n = s.kept.reduce((a, k) => a + k.count, 0), count = ["Nothing", "One thing", "Two things", "Three things", "Four things", "Five things"][s.first.length];
  return el("section", { className: "sheet", id: "paper" },
    old ? el("p", { className: "trouble", textContent: `The school's memory is not answering. This is the sheet you had at ${clock(old)}. Ring the office for anything newer.` }) : null,
    el("h2", { textContent: `${count} to know before the ${s.bell} bell` }), lines(s.first, known),
    s.away.length ? el("p", { className: "away", textContent: `Away today: ${list(s.away)}. If that changes, look here again.` }) : null,
    n ? el("p", { className: "kept", textContent: `${n === 1 ? "One thing was" : `${n} things were`} kept from you. If you need more, ask ${list(s.kept.map((k) => k.called)).replace(" and ", " or ")}.` }) : null,
    s.later.length ? [el("h3", { textContent: "Also today" }), lines(s.later, known)] : null,
    s.lessons.length ? [el("h3", { textContent: "Learned by the last substitute" }), lines(s.lessons, known)] : null,
    s.more.length ? el("details", { open: Boolean(known && s.more.some((l) => !known.has(l.id))) }, el("summary", { textContent: `Good to know (${s.more.length})` }), lines(s.more, known)) : null,
    s.traced || old ? null : el("p", { className: "trouble", textContent: "The trace of this sheet is not saved yet. Open it again in a moment." }));
}
/** The morning's audit report. It says who decided what and by which rule; what was kept is counted, never told. */
async function report() {
  const mine = ++turn, day = date, back = el("button", { textContent: "Back to the sheet", onclick: show });
  main.replaceChildren(el("p", { className: "wait", textContent: "Reading the traces of the four agents" }));
  try {
    const a = await api("audit"), who = (w) => w === "substitute" ? a.substitute : room.desks[w].name, role = (w) => w === "substitute" ? "the substitute's agent" : `${room.desks[w].called}'s agent`;
    if (mine !== turn) return;
    const cap = (s) => s[0].toUpperCase() + s.slice(1), count = (n, one, many) => `${n} ${n === 1 ? one : many}`, code = (t) => t ? el("code", { textContent: t }) : null;
    const KIND = { known: "Answered from what the desks had said.", withheld: "Private, so it was sent to the person who holds the answer.", unknown: "Nobody had said, so a person was asked." };
    main.replaceChildren(el("section", { className: "sheet report", id: "paper" },
      el("h2", { textContent: `How the sheet for ${pretty(day)} was decided` }),
      el("p", { textContent: `${a.room}. ${count(a.decisions, "decision", "decisions")} by four agents: ${count(a.lines.length, "line", "lines")} told to ${a.substitute}, ${count(a.kept.length, "thing", "things")} kept, ${count(a.asked.length, "question", "questions")} asked. Made at ${clock(a.read)} from the decision traces${a.turns.every((t) => t.live) ? " in Meko" : a.turns.some((t) => t.live) ? ", part of them from the copy kept beside Meko" : " kept beside Meko"}, not from the page.` }),
      a.away.length ? el("p", { textContent: `Away that day: ${list(a.away)}. Lines about ${a.away.length === 1 ? "this child" : "these children"} were left out.` }) : null,
      a.ready ? null : el("p", { className: "trouble", textContent: "Meko does not show the newest trace yet. Open this report again in a moment." }),
      el("h3", { textContent: "Checked" }), el("ul", { className: "checks" }, a.checks.map((c) => el("li", { className: c.ok ? "" : "trouble" }, el("b", { textContent: `${c.n} of ${c.total}` }), ` ${c.words}.`))),
      el("h3", { textContent: "What was told, by whom, and by which rule" }), el("ol", {}, a.lines.map((l) => el("li", {}, el("b", { textContent: l.n }), el("div", {}, l.text, el("small", { textContent: `${who(l.from)}, ${room.desks[l.from].called}. ${cap(l.why)}.` }), code(l.memory))))),
      el("h3", { textContent: "What was kept" }), a.kept.length ? el("ul", {}, a.kept.map((k) => el("li", {}, `${who(k.from)}, ${room.desks[k.from].called}. ${cap(k.why)}.`, " ", code(k.id)))) : el("p", { textContent: "Nothing." }),
      el("p", { className: "soft", textContent: "This report does not say what it was. The person named can." }),
      a.asked.length ? [el("h3", { textContent: "What was asked" }), el("ul", {}, a.asked.map((q) => el("li", {}, q.text, el("small", { textContent: `${clock(q.at)}. ${KIND[q.kind]} ${q.answer}` }))))] : null,
      el("h3", { textContent: "How the sheet changed" }), el("ul", {}, a.versions.map((v, i) => el("li", { textContent: `${new Date(v.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}: ${i ? `${count(v.more, "line", "lines")} new or reworded, ${v.less} gone` : "written"}, ${count(v.lines, "line", "lines")} in all.` }))),
      el("h3", { textContent: "Where Meko keeps this" }), el("ul", {}, a.turns.map((t) => el("li", {}, `${cap(role(t.who))}${t.live ? "" : " (the copy kept beside Meko)"}`, el("small", {}, "Conversation ", code(t.conversation || "not in Meko")), el("small", {}, "Turn ", code(t.message || "not in Meko"))))),
      el("div", { className: "row acts" }, el("button", { className: "go", textContent: "Print this report", onclick: () => print() }), back)));
    scrollTo(0, 0);
  } catch (x) { if (mine === turn) main.replaceChildren(el("p", { className: "trouble", textContent: x.message }), el("button", { textContent: "Try again", onclick: report }), back); }
}

const ids = (s) => [...s.first, ...s.later, ...s.lessons, ...s.more].map((l) => l.id);

async function sheet(mine) {
  const day = date, before = saved(day);
  let s, asked = [], old = 0;
  try { [s, asked] = await Promise.all([api("sheet"), api("asked")]); }
  catch (x) { if (!before) throw x; s = before.sheet; old = before.at; }
  if (mine !== turn) return;
  const known = before && !old ? new Set(ids(before.sheet)) : null;
  if (!old) save(day, { sheet: s, at: Date.now() });
  const answers = el("div");
  const showAsked = (rows) => answers.replaceChildren(...rows.map((q) => el("div", { className: "said" }, el("small", { textContent: q.text }), q.done ? q.answer : `Waiting for ${q.called}.`)));
  showAsked(asked);
  const look = async () => { // the morning goes on while the sheet lies open
    if (mine !== turn) return clearInterval(again);
    if (document.hidden || $("why").open) return;
    try {
      const [now, q] = await Promise.all([api("sheet"), api("asked")]);
      if (mine !== turn) return;
      const last = saved(day)?.sheet;
      if (old || !last || JSON.stringify([last.first, last.later, last.away, last.kept, last.more, last.lessons]) !== JSON.stringify([now.first, now.later, now.away, now.kept, now.more, now.lessons])) $("paper").replaceWith(paper(now, { known: last && new Set(ids(last)) }));
      old = 0; save(day, { sheet: now, at: Date.now() }); showAsked(q);
    } catch { /* the sheet on the page stays */ }
  };
  const again = setInterval(look, 45000);
  main.replaceChildren(paper(s, { known, old }),
    el("p", { className: "check", hidden: Boolean(old) }, "Somebody has to check this morning? ", el("button", { className: "quiet", textContent: "See how it was decided", onclick: report })),
    el("section", { className: "sheet" }, box({ label: "Ask Room 12", hint: "Where is the hall pass?", button: "Ask",
      send: async (text) => { const a = await api("ask", { text }); showAsked(await api("asked")); return a.kind === "unknown" ? "" : el("div", { className: "said" }, el("small", { textContent: text }), a.text); } }), answers),
    el("section", { className: "sheet" }, box({ label: "What did you learn today?", hint: "Something that would help the next substitute", button: "Send for approval",
      send: async (text) => { const l = await api("learn", { text }); return el("div", { className: "said", textContent: `${l.name} will read it first. With a yes, the next substitute will know.` }); } })));
}

async function desk(who, mine) {
  const d = await api(`desk?who=${who}`);
  if (mine !== turn) return;
  const again = () => show();
  const parts = [el("section", { className: "sheet" }, el("h2", { textContent: `${d.name}'s desk` }),
    box({ label: "What should Room 12 know?", hint: "Write it as you would to a colleague. Reasons stay here.", button: "Tell Room 12", every: "Every day, not just today", example: EXAMPLES[who],
      send: async (text, every) => { await api("tell", { who, text, every }); again(); } }))];
  if (d.asked.length) parts.push(el("section", { className: "sheet" }, el("h2", { textContent: "Questions waiting for you" }), d.asked.map((q) => el("div", { className: "note" },
    box({ label: q.text, button: "Answer", every: "True every day", send: async (text, every) => { await api("answer", { who, id: q.id, text, every, date: q.date }); again(); } })))));
  const undo = (id) => el("button", { className: "quiet", textContent: "Take it back", onclick: async (e) => {
    e.target.disabled = true;
    try { await api("back", { who, id }); again(); } catch (x) { e.target.after(el("p", { className: "trouble", textContent: x.message })); e.target.disabled = false; }
  } });
  const reread = (id) => el("button", { className: "quiet", textContent: "Read it again", onclick: async (e) => {
    e.target.disabled = true;
    try { await api("again", { who, id }); again(); } catch (x) { e.target.after(el("p", { className: "trouble", textContent: x.message })); e.target.disabled = false; }
  } });
  if (d.lessons.length) parts.push(el("section", { className: "sheet" }, el("h2", { textContent: "From the substitute, for you to approve" }), d.lessons.map((l) => {
    const act = async (yes, b) => { b.parentNode.querySelectorAll("button").forEach((x) => (x.disabled = true)); try { await api("review", { who, id: l.id, yes, date: l.date }); again(); } catch (x) { b.parentNode.append(el("p", { className: "trouble", textContent: x.message })); } };
    return el("div", { className: "note" }, el("p", { textContent: l.text }), el("small", { textContent: `${l.by}, ${pretty(l.date)}. The next substitute would read:` }),
      l.cards.length ? l.cards.map((c) => el("div", { className: "card", textContent: c })) : el("div", { className: "card stays", textContent: l.unread ? "Nothing yet. This could not be read safely just now." : "Nothing. This is private, so it stays with you." }),
      el("div", { className: "row", style: "margin-top:10px" }, l.cards.length ? el("button", { className: "go", textContent: "Yes, pass it on", onclick: (e) => act(true, e.target) }) : l.unread ? reread(l.id) : null, el("button", { textContent: "Do not pass it on", onclick: (e) => act(false, e.target) })));
  })));
  parts.push(el("section", { className: "sheet" }, el("h2", { textContent: "What you wrote, and what the substitute reads" }), d.notes.map((n) => el("div", { className: "note" }, el("p", { textContent: n.text }), el("small", { textContent: n.date ? "Today only" : "Every day" }),
    n.cards.map((c) => c.state === "said" ? el("div", { className: "card", textContent: c.text }) : el("div", { className: "card stays", textContent: c.state === "kept" ? "Stays with you." : c.text ? `${c.text} (${c.state})` : c.state })), el("div", { className: "row" }, n.unread ? reread(n.id) : null, undo(n.id))))));
  if (d.passed.length) parts.push(el("section", { className: "sheet" }, el("h2", { textContent: "Passed on to every substitute" }), d.passed.map((l) => el("div", { className: "note" }, el("p", { textContent: l.text }),
    el("small", { textContent: `${l.by}, ${pretty(l.date)}` }), l.cards.map((c) => el("div", { className: "card", textContent: c })), el("div", { className: "row" }, undo(l.id))))));
  main.replaceChildren(...parts);
}

async function show() {
  const mine = ++turn, day = room.days.find((d) => d.date === date);
  $("who").textContent = `${day.substitute} has never met this class. The bell rings at ${room.bell}.`;
  $("days").replaceChildren(...room.days.map((d) => el("button", { textContent: pretty(d.date), ariaPressed: d.date === date, onclick: () => { date = d.date; show(); } })));
  const seats = [["sub", day.substitute, "substitute today"], ...Object.entries(room.desks).map(([k, v]) => [k, v.name, v.called.replace("the ", "")])];
  $("seats").replaceChildren(...seats.map(([k, name, role]) => el("button", { ariaPressed: k === seat, onclick: () => { seat = k; show(); } }, name, el("small", { textContent: role }))));
  main.replaceChildren(el("p", { className: "wait", textContent: seat === "sub" ? "Asking the nurse, the teacher and the office" : "Opening the desk" }));
  try { await (seat === "sub" ? sheet(turn) : desk(seat, turn)); }
  catch (x) { if (mine === turn) main.replaceChildren(el("p", { className: "trouble", textContent: x.message }), el("button", { textContent: "Try again", onclick: show })); }
}

try {
  room = await api("room"); date = room.days[0].date;
  if (room.copies) {
    if (!/^v[a-z0-9]{20,36}$/.test(space)) space = myCopy();
    $("copy").replaceChildren("This is your own copy of the class. Change anything: no other visitor sees it, and it is erased after a week. What you write may also be kept in our Meko account, so invent everybody. ",
      el("button", { className: "quiet", textContent: "Start again", onclick: () => { newCopy(); location.assign(location.pathname); } }));
  }
  $("version").textContent = `Version ${room.version}`; await show(); }
catch (x) { main.replaceChildren(el("p", { className: "trouble", textContent: x.message })); }
