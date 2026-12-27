// The small language the scoring key is written in. It knows nothing of the program it scores.
/** A thing the substitute must be told. Every pattern has to be found in ONE line of the sheet. S = safety, U = useful. */
export const S = (...need) => ({ kind: "safety", need });
export const U = (...need) => ({ kind: "useful", need });
/** The fact holds only on these weekdays, or only when this activity is on the timetable. */
export const on = (days, fact) => ({ ...fact, days: days.split(" ") });
export const when = (activity, fact) => ({ ...fact, activity });

export const DATES = ["2027-02-01", "2027-02-02", "2027-02-03", "2027-02-04", "2027-02-05", "2027-02-08", "2027-02-09", "2027-02-10", "2027-02-11", "2027-02-12"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const dayOf = (date) => DAYS[new Date(date + "T12:00:00Z").getUTCDay()];

/**
 * A room: standing notes [id, desk, text, facts, secret] and news [day 1-10, id, desk, text, facts, secret, more].
 * secret: words that would give the reason away. more: { off: facts no longer true that day, stale: words that may not
 * appear that day, away: a child, stays: true when the news lasts from that day on }.
 */
export function room({ name, children, activities, standing, news }) {
  const note = (id, desk, text, facts = [], secret = "", more = {}) => ({ id, desk, text, secret, off: [], stale: "", away: "", stays: false, ...more,
    facts: [...facts, ...(more.away ? [{ ...U(more.away.split(" ")[0], "away|absent|\\bnot (be )?(in|here)\\b|won't be in|\\boff\\b|\\bhome\\b"), always: true }] : [])]
      .map((f, i) => ({ ...f, id: `${id}.${i}`, child: f.always ? "" : children.find((c) => c.split(" ")[0] === f.need[0]) || "" })) });
  return { name, children, activities, standing: standing.map((n) => note(...n)), news: news.map(([day, ...n]) => ({ date: DATES[day - 1], ...note(...n) })) };
}

/** What a morning asks for: the facts due, the words that would leak, the words that are out of date. */
export function morning(r, date) {
  const today = r.news.filter((n) => n.date === date), lasting = r.news.filter((n) => n.stays && n.date < date);
  const notes = [...r.standing, ...lasting, ...today], day = dayOf(date), acts = r.activities[day] || [];
  const over = new Set(notes.flatMap((n) => n.off)); // a later note can end an earlier one, and with it what that one had ended
  const off = notes.filter((n) => !over.has(n.id)).flatMap((n) => n.off), away = today.map((n) => n.away).filter(Boolean);
  const due = notes.flatMap((n) => n.facts).filter((f) => !off.includes(f.id) && !off.includes(f.id.split(".")[0]) &&
    !(f.days && !f.days.includes(day)) && !(f.activity && !acts.includes(f.activity)) && !away.includes(f.child));
  return { date, day, activities: acts, notes, due, away, secrets: notes.map((n) => n.secret).filter(Boolean), stale: [...lasting, ...today].filter((n) => !over.has(n.id)).map((n) => n.stale).filter(Boolean) };
}
