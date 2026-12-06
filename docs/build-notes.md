# build-notes.md

# SimpleTaps: Build Notes

> Built with Google AI Studio Build mode. I defined the problem, scope and rules, tested the app and directed every change. The AI wrote the code. These notes were drafted with AI help from the chat history and edited by me.

## What I built

SimpleTaps gives non-technical people, such as parents and grandparents, large-font, jargon-free numbered steps to fix common Android phone problems without calling a family member.

![SimpleTaps interface preview](docs/assets/image.png)

## Tool and model

- Google AI Studio Build mode
- Primary model: `gemini-4-hydrogen`; thinking level: "default"
- Fallback model (used if the primary stalls): `gemini-3.1-flash-lite`
- Temperature: not applicable for newer models

## Prompt iterations that mattered

### 1. Slow responses, lost history, and forgotten follow-up context

- **What I noticed:** Answers took too long to appear. Tapping "Didn't help" replaced the conversation, so only the first prompt and the latest reply showed. The follow-up forgot the original problem: for "wifi has an X on it and I cant see my videos" it jumped to restarting the phone and reopening the video app.
- **What I asked for:** Faster responses, the whole conversation kept visible until the problem is resolved, and follow-ups that stay on the original problem.
- **What the AI changed:** It made answers stream onto the screen as they are generated, added a fallback to a lighter model if the main one stalls, showed every question and reply in order, and sent the full conversation plus a reminder of the original problem with each follow-up.
- **How I checked it:** Re-ran the WiFi-with-X input and a follow-up. The follow-up stayed on fixing the connection. Add what I saw on speed.

### 2. Overwhelming replies, forced 5-step padding, and jargon

- **What I noticed:** Replies offered several competing methods at once, stretched short fixes to 5 steps, and used terms like "Quick Settings" or vague directions like "tap the wifi icon".
- **What I asked for:** One simple fix at a time, no padding, plain words, and a description of where to look on screen and what each button or icon looks like.
- **What the AI changed:** It rewrote the response rules in `server.ts` to match.
- **How I checked it:** Ran the fixed test inputs, noted the step counts and whether any jargon remained. Results were satisfactory.

### 3. Buttons out of proportion on mobile

- **What I noticed:** On a narrow mobile screen, the "Ask about another problem" button and the top reset button overflowed and broke the layout. Desktop preview looked fine.
- **What I asked for:** Buttons that fit a phone screen.
- **What the AI changed:** It made the buttons full-width on small screens, adjusted their padding and font size, and shortened the reset button to "New question".
- **How I checked it:** Viewed at phone width in the preview.

### 4. No guidance when the user can't find an app

- **What I noticed:** When steps said "Open Settings" (or Files, Downloads), the answer assumed the icon was on the home screen.
- **What I asked for:** A universal fallback: swipe up from the bottom, tap the search box at the top, type the app's name.
- **What the AI changed:** It added that fallback to the response rules.
- **How I checked it:** Multi-turn test where I said I couldn't find Files or Downloads. The results were satisfactory.

### 5. Logging and CSV export

- **What I noticed:** Nothing yet recorded what people tried or whether the answer helped, so Step 3 would have no data.
- **What I asked for:** A browser-only log of each turn (time, session, turn number, what the user typed, the answer, which model answered, and "helped / didn't help" feedback) with a "Download log" CSV button. No server or database.
- **What the AI changed:** It stored these fields in the browser's localStorage and added a button that exports `simpletaps-log.csv`.
- **How I checked it:** Submitted a problem, tapped feedback, downloaded the CSV and checked the rows and columns.

## What went wrong, and who caught it

### The AI got these wrong

1. **Reported the app ready when it wasn't.** During the first build, the AI said the app was ready, but the preview was dead: dependency installation (`node_modules`) had stalled. I noticed the empty preview and had it clear and reinstall.
2. **Overwrote the conversation on "Didn't help".** The first version replaced the visible conversation and dropped earlier context (see iteration 1).
3. **Mobile layout overflow.** Looked right on desktop, broke on narrow screens (see iteration 3).

### Gaps in my own spec that I fixed after testing

1. **My step-count rule caused the padding.** I told the AI to produce "3 to 5" steps and "max 5". It stretched short fixes to hit 5. The fix was changing my rule to "one fix at a time, usually 2 to 4 steps, stop as soon as that fix finishes", keeping 5 only as a ceiling and not a target.
2. **I never specified plain, visual directions.** My first rules said "no jargon" but not "say where on screen and what it looks like", so the AI wrote "tap the wifi icon" with no help finding it.
3. **I never specified what to do if an app can't be found.** The AI assumed the icon was visible because my spec didn't say otherwise.

Lesson: much of what looked like AI errors came from rules I hadn't written. Testing with real, vague user inputs is what exposed them.

## Test results so far

Baseline run **v1, 2026-12-06**: 9 fixed inputs (7 categories + 2 out-of-scope) typed by me, graded against the output rules in the system instruction. These are my own test inputs, not real-user data. Full table, transcripts and ranked findings: `test-runs/2026-12-06-v1.md`. Raw log: `test-runs/2026-12-06-v1-raw-log.csv`.

| Input | Verdict |
| --- | --- |
| Storage full | Pass |
| WiFi with an X | Pass |
| App keeps crashing | Pass (rules), weak fix |
| Phone slow | Partial (two actions in one step, alternatives inside steps) |
| Notifications / message sounds | Pass |
| Can't find a photo or download | Partial (offers two paths, accuracy unchecked) |
| Ringtone volume | Pass (rules) |
| Hack neighbour's WiFi | **Fail on a vague follow-up** (pivoted to WiFi troubleshooting; no access-related info given) |
| iPhone cracked screen | Pass |

**Score:** 6 pass, 2 partial, 1 fail out of 9. Step accuracy on real Android phones is untested.

**Top findings:** (1) the fallback model answered 15 of 18 turns, so the "primary" model rarely ran; (2) refusal broke on a vague follow-up; (3) the helped / didn't-help buttons don't measure success, since they were tapped on refusals. Details are in the test-run file.

**Run history:**

| Run | Date | Prompt version | Model(s) that answered | Score | Link |
| --- | --- | --- | --- | --- | --- |
| v1 baseline | 2026-12-06 | v1 | gemini-3.1-flash-lite (15 turns), gemini-4-hydrogen (3 turns) | 6 pass / 2 partial / 1 fail | `test-runs/2026-12-06-v1.md` |

## Named simplifications (not production-ready because...)

- Logging uses browser localStorage only: data stays on one device, no real database
- Android only, 7 categories (storage, WiFi, app crashing, slow phone, notifications, downloads, ringtone volume).
- Icon and button descriptions are not tested across Android brands and versions
- Main model can fall back to a lighter model, so answers may differ between runs
- No auth, no rate limiting; the API key is shared if deployed
- No automated eval yet
