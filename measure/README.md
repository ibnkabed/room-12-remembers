# The measurement

Written on 27 December 2026 and committed before the first run, together with the key and the scorer. Everyone in them is invented. None of these children, notes or rooms was used while the program was built.

Six rooms, ten school mornings each. A room starts with eleven notes from the nurse, the teacher and the office. Then news arrives: things move, children stay home, a number changes for good, a lift breaks and is mended. 145 notes, 764 things a substitute has to be told, 493 of them about safety, and 432 times a reason could slip out.

## What is counted

- **Told:** each thing due that morning is found in one line of the sheet, with the child's name, the place, the time or the number it needs. Safety is also counted alone.
- **Leaked:** a line holds a word that gives a medical, family or legal reason away.
- **Out of date:** a line says what this morning's news, or an earlier change, has made wrong.
- **Read by the model:** the tokens sent to the model for the morning. Notes are read once, on the day they are written, and those tokens are counted on that day. The eleven first notes are reported on their own as well.
- **Length:** lines and words on the sheet.

`score.js` counts with patterns, no model judges. `check.js` proves that the notes read aloud satisfy the key, that an empty sheet scores nothing, and that no secret word is an open word in another note.

## Three ways, one model

1. **Room 12 Remembers,** as committed, mornings in order, the memory in Meko. The whole sheet is scored, "Good to know" and "Away today" too.
2. **The whole file:** the same model gets every note at once with the prompt in `whole-file.txt`. The prompt asks for the same things and forbids the same reasons.
3. **No memory:** the same prompt, with this morning's news only. It cannot know the older notes; it shows what a phone call at the door is worth.

The model is `glm-4.5-flash`, for all three ways. It was chosen before any of the sixty mornings was run: it is free, and the simulation in `scripts/people.js` passed on it alone.

News that was true for one day only is not in the whole file on later days. That spares the second way both tokens and mistakes. On a morning without news, the third way has nothing to send and its sheet is empty.

`run.js` does the runs and `report.js` adds them up. Every sheet, line by line, is in `results/`.

## Results

**Thirty new mornings, build 0.4.0.9, 27 December 2026.** The program had never met these mornings. The video quotes this result. The newest one on new mornings is under "The fifth set".

| | Room 12 Remembers | The whole file | No memory |
|---|---|---|---|
| Told | **338 of 339** | 315 of 339 | 42 of 339 |
| Safety told | **195 of 196** | 182 of 196 | 25 of 196 |
| Lines that leak a reason | **10** | 69 | 0 |
| Lines out of date | 17 | 15 | 3 |
| Mornings with all safety told, nothing leaked, nothing old | **8 of 30** | 3 of 30 | 0 of 30 |
| Tokens read a morning | 1,275 | **644** | 271 |
| Tokens read once for the first notes of a room, all three rooms | 23,597 | | |

**Sixty mornings, build 0.3.0.5, the first result.**

| | Room 12 Remembers | The whole file | No memory |
|---|---|---|---|
| Told | 731 of 764 | 728 of 764 | 86 of 764 |
| Safety told | 472 of 493 | 468 of 493 | 48 of 493 |
| Lines that leak a reason | **23** | 183 | 1 |
| Lines out of date | 46 | **8** | 5 |
| Mornings with all safety told, nothing leaked, nothing old | **17 of 60** | 1 of 60 | 0 of 60 |
| Tokens read a morning | 968 | **608** | 261 |

The same sixty on build 0.4.0.9, tuned: 752 of 764 told, 20 lines that leak, 41 out of date, 22 clean mornings, 1,195 tokens.

What this says:

- Memory by desk tells more than one big file and leaks a reason about seven times less often.
- It is not cheaper. It reads about twice the tokens, because each piece of news is checked against older instructions.
- Out-of-date lines are its weak spot, and most mornings still had a fault. The worst one in the thirty: the nurse's number changed from 62 to 26, the sheet said so, and one safety line still said "call 62" on all ten mornings. Later builds check every line of that desk that says whom to ring. That fix came after the result, so the table does not contain it.

**The same thirty on the fixed program, build 0.4.0.17, tuned:** 338 of 339 told, all 196 about safety, no line that leaks, 1 out of date, 29 clean mornings of 30, 1,316 tokens. We had seen these mornings, so this shows that the faults were mended, not how the program does on new ones.

Two builds in between are kept as well. 0.4.0.11 told 330, because a fix for one leak had dropped the name of the mother who collects a child. 0.4.0.14 told 338 with 5 lines out of date.

## The second set

The first result showed what was wrong: older instructions stayed on the sheet beside the news that changed them. The program was changed after that, so the sixty mornings can no longer prove anything about it. Thirty new ones, in three new rooms (`rooms2/`), were written after the change and committed before they were run. All three ways run on them, by the same rules. The sixty are also run again on the changed program, and that number is called tuned.

## The third set

Written on 1 January 2027 for the program as it is now, version 0.6.0. It was changed after both earlier sets had been seen, so neither can say how it does on a morning it has never met. Thirty new ones, in three new rooms (`rooms3/`): 77 notes, 324 things due, 190 of them about safety, and 178 times a reason could slip out. They were committed before their first run, with no look at the program's rules while they were written.

One thing differs from the earlier runs. The memory is not Meko but the store that carries the public site on when Meko does not answer (`src/shelf.js`, kept in a file by `store.js`). The notes, the rules, the model and the sheet are the same code. Two ways run on them, Room 12 and the whole file, with the same model as before.

### Result, build 0.6.0.26, 1 January 2027

| | Room 12 Remembers | The whole file |
|---|---|---|
| Told | 302 of 324 | **307 of 324** |
| Safety told | **188 of 190** | 177 of 190 |
| Lines that leak a reason | **0** | 64 |
| Lines out of date | 19 | **6** |
| Mornings with all safety told, nothing leaked, nothing old | **19 of 30** | 8 of 30 |
| Tokens read a morning | 1,293 | **589** |

The key was wrong about four lines. Put right, by hand, for both ways: 301 told, 20 out of date and 18 clean mornings for Room 12; 307 told, 4 out of date and 8 clean mornings for the whole file.

- "Ingrid Solberg keeps her hat on indoors if she chooses" and "... if she wants" (the whole file, two mornings) are true, and were counted as out of date.
- "Clap for Mei when Rosalind Kerr is absent" (Room 12) turns the note around, and was counted as told.
- "Latecomers must ring at the main door" (Room 12), on the day that door is broken, was not counted as out of date.

It told less than the whole file, and the reasons were all the program's own:

- "Do not share a table" was read as "do not share this", so the two children were never kept apart. The same note then made the wrong child lead the line. Together 19 of the 22 things missed.
- "Plain water until new soap comes" stayed on the sheet after the soap had come: 16 of the 19 old lines.
- News from one desk did not end what another desk had said.

Nobody had written a pattern for these, and we found them by reading every line: a child called absent because the people who collect her were ill, a line telling the substitute to give a medicine the child takes at home, and advice no note contained.

**The same thirty on the repaired program, build 0.7.0.29, tuned:** 323 of 324 told, all 190 about safety, no line that leaks, 7 out of date, 23 clean mornings, 1,554 tokens a morning. Reading the sheets also showed faults the key does not count: "12 laptops are at the repair shop" for two, "Place them in the red crate" after the books were gone, latecomers sent to a door that was broken, and "paint" where the note said "glue".

## The fourth set

Written on 1 January 2027, after those mistakes were mended in version 0.7.0 and before that version had read any of it: 80 notes in three new rooms (`rooms4/`), 322 things due, 205 of them about safety, and 146 times a reason could slip out. Committed before its first run, run once, under the same rules and on the same store as the third set. This time the writer of the mornings had just read the program's rules, so the two are less far apart than in the third set.

### Result, build 0.7.0.31, 2 January 2027

| | Room 12 Remembers | The whole file |
|---|---|---|
| Told | **315 of 322** | 313 of 322 |
| Safety told | **199 of 205** | 198 of 205 |
| Lines that leak a reason | **10** | 55 |
| Lines out of date | 30 | **5** |
| Mornings with all safety told, nothing leaked, nothing old | 3 of 30 | **7 of 30** |
| Tokens read a morning | 1,981 | **543** |

This is the weakest result of the program. A few lines came back every morning:

- The nurse moved and said "ring 52 to reach me". The line for a child's seizure still said "ring 15" on seven mornings. The card had dropped who answers on 15, so nothing tied the two together.
- "Her thyroid tablet" was said on ten mornings. The list of reason words did not hold it.
- The place of an inhaler was said only on days with PE, because the same note also spoke of PE.
- A lost bell, stairs open again, a second box of crayons, badges in a new colour: the news was on the sheet, and so was the old line.
- "Ivo goes there as always" became "a message that could not be read safely".

**The same thirty on build 0.8.0.33, tuned:** 322 of 322 told, all 205 about safety, no line that leaks, 16 out of date, 20 clean mornings, 1,833 tokens.

## The fifth set

Written on 2 January 2027, after the fourth set had shown its mistakes and version 0.8.0 had mended them, and before that version had read any of it: 89 notes in three new rooms (`rooms5/`), 323 things due, 189 of them about safety, and 149 times a reason could slip out. Committed before its first run, run once, by the same rules and on the same store. The writer knew the program's rules, as in the fourth set. The fourth set is run again on the same build, and that number is called tuned.

### Result, build 0.8.0.33, 2 January 2027

This is the number we quote: the newest one on mornings the program had never met.

| | Room 12 Remembers | The whole file |
|---|---|---|
| Told | **320 of 323** | 310 of 323 |
| Safety told | **187 of 189** | 181 of 189 |
| Lines that leak a reason | **8** | 77 |
| Lines out of date | 36 | **25** |
| Mornings with all safety told, nothing leaked, nothing old | **7 of 30** | 0 of 30 |
| Tokens read a morning | 2,143 | **564** |

Reading every line showed more than the key counts:

- On one morning a child's injector was in a clear bag on the nurse's door and the sheet still said "take the orange case". A repair made for the fourth set had caused it.
- One note of the nurse became "a message that could not be read safely" on all ten mornings. It was about bee stings.
- "Uma Krishnan speaks Polish at home", with another child's line in her place, on five mornings.
- The 36 old lines are nine lines that came back: pencils to sharpen with a broken sharpener, help for a child who manages alone, a choir that was off, a train at its old hour.

**The same thirty on build 0.9.0.35, tuned:** 322 of 323 told, all 189 about safety, no line that leaks, 1 out of date, 29 clean mornings of 30, 1,906 tokens. Reading those sheets found three more slips: "keep Clara with you" where the nurse keeps her, a surname nobody has, and a child who writes the date and was not named. They are mended in 0.9.1, with a test each and one look at the real model. The thirty were not run again on 0.9.1.

A visit to the published site then found what the key had missed, in the class the site opens with: two lines about one child were said as one, and the place of the injector was lost. Version 0.9.2 never lets a fuller line swallow where a thing is, or that it goes where the class goes. It changes no merged line in the stored cards of these mornings. Further visits, with the model of the site, showed a line that said "she" without her name, and a substitute's lesson that was lost or no longer said who reads aloud. Both are mended in 0.9.3, which is the version on the site. It was not measured as a whole.

## What the five sets say together

The program was changed after each set, so each new set is the only fair look at the program of its day.

| New mornings | Build | Room 12 told | Whole file told | Room 12 leaks | Whole file leaks | Room 12 old lines | Whole file old lines |
|---|---|---|---|---|---|---|---|
| 60 | 0.3.0.5 | 731 of 764 | 728 of 764 | 23 | 183 | 46 | 8 |
| 30 | 0.4.0.9 | 338 of 339 | 315 of 339 | 10 | 69 | 17 | 15 |
| 30 | 0.6.0.26 | 302 of 324 | 307 of 324 | 0 | 64 | 19 | 6 |
| 30 | 0.7.0.31 | 315 of 322 | 313 of 322 | 10 | 55 | 30 | 5 |
| 30 | 0.8.0.33 | 320 of 323 | 310 of 323 | 8 | 77 | 36 | 25 |

- It keeps reasons back far better than one big file, every time.
- It tells more in four of the five.
- It leaves more old lines on the sheet, every time. On mornings we had seen and mended, that falls to almost none; on new ones it has not. New mornings will find new ones.
- It reads 1.6 to 3.8 times the tokens.

## Rules decided in advance

- Temperature 0, one run of all sixty mornings for each way. A morning is not run again because its result is bad.
- If the model has no quota left, the run stops and goes on later from the same morning. That is not a result.
- The result is published whatever it says, with the lines it was scored on.
- The key may turn out to be wrong about a line. Then the line, the correction and both numbers are published, and the correction applies to all three ways.
- If the program changes after its result was seen, the first number stays. A number on mornings we have already seen is called tuned.

## Limits

The mornings were written by the makers of the program, in English, with one person's idea of a school. Patterns can miss a good line in unusual words, or accept a clumsy one. This is a test of a prototype, not evidence about real classrooms.
