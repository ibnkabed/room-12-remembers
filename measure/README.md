# Sixty mornings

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

## The second set

The first result showed what was wrong: older instructions stayed on the sheet beside the news that changed them. The program was changed after that, so the sixty mornings can no longer prove anything about it. Thirty new ones, in three new rooms (`rooms2/`), were written after the change and committed before they were run. All three ways run on them, by the same rules. The sixty are also run again on the changed program, and that number is called tuned.

## Rules decided in advance

- Temperature 0, one run of all sixty mornings for each way. A morning is not run again because its result is bad.
- If the model has no quota left, the run stops and goes on later from the same morning. That is not a result.
- The result is published whatever it says, with the lines it was scored on.
- The key may turn out to be wrong about a line. Then the line, the correction and both numbers are published, and the correction applies to all three ways.
- If the program changes after its result was seen, the first number stays. A number on mornings we have already seen is called tuned.

## Limits

The mornings were written by the makers of the program, in English, with one person's idea of a school. Patterns can miss a good line in unusual words, or accept a clumsy one. This is a test of a prototype, not evidence about real classrooms.
