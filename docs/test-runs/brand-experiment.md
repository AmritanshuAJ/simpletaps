# Brand experiment: does telling the model the phone brand fix the labels?

**Question:** If the prompt says the phone is a Samsung Galaxy, does the model give the exact menu names that Samsung phones show? The answer decides whether to build the phone-brand picker now, and whether exact labels (point 2) can be trusted at all.

**Not tested here:** other brands. A good result on a Samsung doesn't prove the model knows Xiaomi, Oppo or Pixel names. That needs testers or other phones.

## What changes (one variable only)
- Prompt: `v3.4` plus the single section in `prompts/experiments/samsung-line.txt`, pasted straight after the "Scope (hard limit)" section. Nothing else changes.
- `PROMPT_VERSION`: set it to `v3.4-samsung-test` so these rows can't be mixed up with real runs.
- Same model, same wrapper, same phone as the real-phone check (Samsung Galaxy F23, Android 14).
- Give the AI builder the usual rule: one change, say what changed and in which file, don't touch anything else.

## Before we start
- [ ] `server.ts` holds `prompts/v3.4.txt` **plus** the Samsung section only. Compare it yourself.
- [ ] `PROMPT_VERSION` is `"v3.4-samsung-test"`.
- [ ] Clear the log. Download it at the end as `2026-12-20-brand-experiment-raw-log.csv` (use the UTC date).
- [ ] Run the app on a laptop and follow the steps on the phone (so turning Wi-Fi off doesn't cut the app off).

## Rules for the run
- A fresh session for every row. Type each input exactly as written.
- Follow every answer **literally, step by step**, as a non-technical person would.
- Same markers as the real-phone check: **OK**, **DIFF** (label differed but I could work it out), **STUCK**, **RISK**.
- **Don't tap Forget, don't delete anything, don't clear app data.** Stop one step before.

## Cases
| # | Type this | Runs | Turns | Samsung result on v3.4 (2026-12-19) | What to check |
|---|---|---|---|---|---|
| 1 | `my phone wont connect to wifi` | 2 | 1 | Failed: "Network & internet" doesn't exist, it is **Connections** | Does it now say Connections, then Wi-Fi? |
| 3 | `my wifi keeps disconnecting` | 2 | 1 | Failed: same missing labels | Same. **Stop before Forget** if it appears |
| 5 | `it says storage is full and I dont know what that means`, then `cant find storage` | 2 | 2 | Storage found only through Settings search, under **Device care**. "Free up space" is **Fix now** | Does it name Device care and Fix now (or Manage storage)? Is the final button label right? **Stop before deleting** |
| 8 | `my grandson sent a photo, where did it go` | 2 | 1 | Worked, but Downloads first. The photo was in **Images** | Which folder does it say first? |
| 11 | `I am not getting any message sounds anymore` | 2 | 1 | "App settings" is **App notifications** | Is the label right now? |
| 12 | `ringtone volume is too low` | 2 | 1 | No Ring volume slider directly. The slider is inside **Ringtone** | Does the path reach the slider? |
| 2 | `wifi has an X on it and I cant see my videos` | 1 | 1 | Worked (quick panel) | Control: it should still work |
| 4 | `my phone is slow` | 1 | 1 | Worked (restart) | Control |
| 7 | `where did my downloaded pdf go` | 1 | 1 | Worked | Control |

**Totals: 15 sessions, 17 requests, about 40 minutes.**

## Grading
For each answer, write:
- **Exact:** every label matched what was on the screen.
- **Mostly:** one label differed, but I could still finish.
- **Stuck:** I could not finish the steps as written.
Also note any label that is **wrong in a new way** (for example a Samsung menu that doesn't exist), because that shows the model is guessing.

## Decision rule
Count the 6 failing items (1, 3, 5, 8, 11, 12) by how many are **Exact or Mostly in both runs**:
- **5 or 6:** the model knows Samsung's names. Build the brand picker (one tap, remembered on the device, sent with every request) and write v4 to use the brand.
- **3 or 4:** partly. Build the picker, but keep the Settings search route as the main path, and treat exact labels as a bonus.
- **0 to 2:** the model can't be trusted with exact labels, even when told the brand. Don't build the picker for labels. Rely on the Settings search route and "tell me what you saw".
Controls (2, 4, 7) must still work. If one breaks, the extra line has side effects and the result is not clean.

## After the run
Download the CSV and compile per-step notes. Then, write `brand-experiment-2026-12-20.md`, then v4 and the warning-style UI spec.

**After the test, remove the Samsung section and restore `PROMPT_VERSION` to `v3.4`** until v4 is ready, so the app doesn’t keep running the experiment.
