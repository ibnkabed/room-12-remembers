<img src="art/icon.png" width="120" alt="A green classroom door with the number 12, opening onto morning light and a sheet of paper">

# Room 12 Remembers

A substitute teacher walks into a class they have never met. By the first bell, they know the five things that matter today.

Four agents share what they know through [Meko](https://mekodata.ai). The nurse, the class teacher and the office each keep a datapack of their own. The substitute's agent gets what to do, never the medical, family or legal reason, and says when something was kept.

<img src="art/sheet.png" width="560" alt="The morning sheet: five things to know before the 8:05 bell, each with who said it and a Why link, and a line saying that two things were kept">

**[Try it: room-12-remembers.abdullashammary.workers.dev](https://room-12-remembers.abdullashammary.workers.dev)**. No account. You get your own copy of the class and can sit at every desk.

## Why

A teacher who falls ill at six in the morning leaves no note. The nurse knows about the injector, the office knows who may collect whom, the class teacher knows who must not sit together, and none of them is in the room at 8:05. A folder with everything in it would tell a stranger what no stranger should read.

The United States alone had about 444,530 short-term substitute teachers in May 2023 ([Bureau of Labor Statistics](https://www.bls.gov/oes/2023/may/oes253031.htm)). A review of 29 studies reports that some of them get no written word on how the school runs, and plans that are not clear ([Education Week](https://www.edweek.org/teaching-learning/substitute-teachers-would-like-you-to-stop-treating-them-like-babysitters/2023/11)).

## What works

1. A member of staff writes a note as they would to a colleague. A model proposes cards for that one note; the rules in `src/rules.js` decide what may leave the desk.
2. The morning sheet: safety first, then what changed today, then what is due. Five things at the top.
3. "Why?" on every line is read back from the decision trace in Meko: who said it, by which rule, and the ids of the turn and the memory.
4. The substitute asks. A card or the staff handbook answers. A private question is sent to the person who holds it. When nobody has said, that person is asked and the answer comes back.
5. "See how it was decided", under the sheet, is the morning's audit report: every line with who said it and by which rule, what was asked, how the sheet changed, and how many things were kept, never what they were. It is made from the traces of all four agents, checks them against each other, and prints.
6. At the end of the day the substitute writes what they learned. It reaches the next substitute only after a yes: from the class teacher, or from the desk whose safety instruction it touches.

## Does it help?

Thirty school mornings in three invented rooms, written and committed before the program met them. The same free model (`glm-4.5-flash`) on both sides.

| | Room 12 Remembers | One file with every note |
|---|---|---|
| Things the substitute had to be told | **320 of 323** | 310 |
| of them about safety | **187 of 189** | 181 |
| Lines that gave away a private reason | **8** | 77 |
| Lines that were out of date | 36 | **25** |
| Mornings with no fault in safety, privacy or age | **7 of 30** | 0 |
| Tokens read a morning | 2,143 | **564** |

It tells more and leaks far less. Old instructions that outlive their news are its weak spot, and it costs about four times the tokens. We mended what these mornings showed and ran the same thirty again: 322 of 323 told, no leak, 1 old line, 29 mornings of 30 without a fault. We had seen them by then, so that shows the repairs, not how it does on a new morning.

This was the fifth set of new mornings; the program was changed after each. The results of all five, the weak ones too, every sheet and the rules we set in advance are in [measure/](measure/README.md). The video quotes the second set (338 of 339).

## When something goes wrong

- A note no model can read becomes "Ring before the bell", and the desk can have it read again.
- What a model calls private is read a second time, so a reason never hides its instruction.
- A thing that goes along with the class is not said to stay in its place "at all times".
- The sheet says each thing once, however many notes or cards say it.
- A desk that does not answer is named on the sheet. If Meko is away, the page shows the last sheet and its time.
- A writer can take back a note or an approved lesson. What it had replaced is true again.

## What Meko does here

Separate datapacks for each desk, memories for every note and card, conversations with decision traces, context search over cards and the handbook in the knowledge base, the sheet as an artifact, and promoted memories for approved lessons.

## Run it

Node 22 or newer, no packages to install.

| Name | Value |
|---|---|
| `MEKO_API_KEY` | your Meko key |
| `MEKO_MCP_URL`, `MEKO_API_URL` | only for Meko on your own computer |
| `DATAPACKS` | a name pattern, `room12-{who}` when left out |
| `MODEL_URL`, `MODEL_NAME`, `MODEL_KEY` | any OpenAI-compatible chat address |
| `MODEL_HEADERS`, `MODEL_EXTRA` | JSON, optional |

```
npm run seed     # the invented class
npm start        # http://127.0.0.1:4112
npm test         # the rules
npm run day      # one whole day against a real Meko
npm run people   # a simulation: invented people in three classrooms, each with their own copy
npm run measure:check   # the frozen mornings and their key, see measure/README.md
npm run measure:report  # the first result, added up from measure/results; add "-- fifth" for the newest
```

`npm run publish-site` puts the public site on Cloudflare: `host/worker.js`, with the model `glm-4.7-flash` on Workers AI. `node scripts/ready.js` writes the invented class to your Meko first, and `npx wrangler secret put MEKO_API_KEY` gives the site its key. `npm run visit -- <address>` is the simulation on the published copy.

`npm run stamp` writes the build number from committed code.

## The public site

- The class it opens with was written to Meko once, by `scripts/ready.js`, and every record and trace in `seed/ready.json` carries the id Meko gave it. All visitors share it, so looking costs nothing.
- What a visitor writes is in their own copy and, while Meko answers, in our Meko datapacks. The copy is erased a week after its last change. The words in Meko are not.
- A lesson approved on the public site is not promoted to Meko's shared memory: strangers would be teaching each other's substitutes.
- When Meko does not answer or its free allowance is used up, the visitor's copy carries on alone, and "Why?" says that the trace is not live. When the model's free allowance for the day is used up, a new note becomes "Ring before the bell".

## Honest limits

- Everyone in Room 12 is invented. Do not put real children in it.
- There is no sign-in: anyone who opens the page can sit at every desk. A school would need one.
- Meko keeps a shared memory until a person removes it on its site. Taking a lesson back shares a correction beside it.
- A model reads the notes. The rules catch the mistakes we have seen, and each desk shows its writer exactly what the substitute reads.

## Additions log

### 2027-01-01

**A first school.** Nobody has used it in a school yet. [PILOT.md](PILOT.md) is the plan for a first one: what has to exist before a real child is in it, six weeks in three steps, and what would make us stop.

### 2027-01-02

**Three more sets of mornings, versions 0.7 to 0.9.3.** Each set showed mistakes, and each mistake has a rule and a test now (`test/third.test.js`, `fourth.test.js`, `fifth.test.js`; 133 tests in all). What changed for a school:

- A desk's new number reaches every line that rings that desk, without asking a model.
- What is broken, lost, closed or used up is asked for no more, and what is open again is not called closed.
- A new hour, colour or place reaches the older line about the same thing.
- What a medicine is for is not said. An allergy becomes "keep bee stings away from Anouk".
- With whom a child leaves is always safety.
- Two lines about one child are said as one only when no place is lost, and a line written again still names the child.
- A substitute's lesson that a model loses or blurs is kept in the substitute's own words, and a desk still has to approve it.
- A line for Tuesday sleeps on Monday, and advice no note contains is taken out.
