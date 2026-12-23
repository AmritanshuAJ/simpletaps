# Brand experiment results, 2026-12-23

**Setup:** `v3.4` plus one Samsung section (`prompts/experiments/samsung-line.txt`), `PROMPT_VERSION = v3.4-samsung-test`, model `gemini-3.1-flash-lite`. I followed the answers on a Samsung Galaxy F23, Android 14.
**Log:** `2026-12-23-brand-experiment-raw-log.csv`, 18 rows, 16 sessions, 08:39 to 09:16 UTC. Planned 17 rows: item 2 was run twice.

## Results (six items that failed or stalled on 2026-12-19)
| Item | Input | Plain v3.4 (12-19) | With the Samsung line: labels | Solves the problem? | Notes |
|---|---|---|---|---|---|
| 1 | wifi won't connect | Failed | Exact, 2 of 2 | Yes | Run 1 swipe-down, run 2 Settings > Connections > Wi-Fi |
| 3 | wifi keeps disconnecting | Failed | Exact, 2 of 2 | Partly | Off and on. No "Forget". May not fix the cause |
| 5 | storage full, then cant find storage | Different labels | Run 1 wrong, run 2 one wrong | Partly | "Free up space" doesn't exist (**Fix now**). Run 1 says scroll down for Storage, which isn't in the list. Run 2 says "Device care". Settings search worked in both |
| 8 | grandson's photo | Worked, with a caveat | Exact (My Files, Downloads) | **No**, 2 of 2 | The photo is in **Images** |
| 11 | no message sounds | Different label | One label differs ("Apps to show as Brief") | **No**, 2 of 2 | Changes the pop-up style, which isn't about sound. Run 2 has 6 steps (limit is 5) |
| 12 | ringtone low | Different labels | Exact, 2 of 2 | Yes | Sounds and vibration > Volume > Ringtone |

**Controls:** item 2 (Wi-Fi X, now the Settings path, 2 of 2), item 4 (restart) and item 7 (PDF, "My Files") all work.

## Reading
- **Labels: 5 of 6** items (1, 3, 8, 11, 12) were right or one label off in both runs. The rule set before the run says 5 or 6 means **build the brand picker.**
- **Fixes: only 2 of 6 clearly solve the problem** (1 and 12). The rule measured labels only, which was a gap in the test design.
- **The brand line doesn't make labels reliable everywhere.** Storage is still wrong.
- **Icon descriptions disagree:** Connections is "a globe" once and "a signal icon" in item 2. At least one is wrong.
- **Limits:** one phone, two runs per item, and nothing about other brands.

## Carried forward
- v4: photos go to Images first; a sound complaint checks sound settings first; a storage warning; verified Samsung labels in the brand section.
- No change to the format: one basic fix, then the user reports back through "Didn't help". No diagnostic questions before a fix (my decision, 2026-12-23).
- v4 keeps the red warning box.
