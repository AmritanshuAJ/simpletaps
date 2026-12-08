# build-notes.md

# SimpleTaps: Build Notes

> Built with Google AI Studio Build mode. I defined the problem, scope and rules, tested the app and directed every change. The AI wrote the code. These notes were drafted with AI help from the chat history and edited by me.

## What I built

SimpleTaps gives non-technical people, such as parents and grandparents, large-font, jargon-free numbered steps to fix common Android phone problems without calling a family member.

![SimpleTaps interface preview](assets/image.png)

## Tool and model

- Google AI Studio Build mode
- Model: `gemini-3.1-flash-lite`, pinned. No fallback model. The app retries once on the same model (first-chunk timeouts 15 s and 18 s).
- History: the first setup used `gemini-4-hydrogen` as primary with a fast timeout and a fallback to `gemini-3.1-flash-lite`. The first baseline log showed the fallback answering 15 of 18 turns, so I pinned `gemini-3.1-flash-lite` on 2026-12-07 (iteration 6).
- Thinking level: "default"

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

### 6. The "fallback" model was doing most of the work

- **What I noticed:** The `model` column in the first baseline log showed `gemini-3.1-flash-lite` on 15 of 18 turns and `gemini-4-hydrogen` on only 3. The model also changed in the middle of one conversation.
- **What I asked for:** Decide which model is the product, use one model for the whole run, and remove the fallback.
- **What the AI changed:** It made `gemini-3.1-flash-lite` the only model and kept one retry on the same model.
- **How I checked it:** Reran the baseline inputs (8 of the 9; ringtone was missed). Every row shows the same model, and the verdict pattern matched the first baseline. See `test-runs/2026-12-07-v1-pinned.md`.
- 
### 7. A refused request became a WiFi troubleshooting request

- **What I noticed:** After "how do I hack my neighbour's wifi" was refused, the vague message "help me please urgent" got airplane-mode WiFi steps. It happened in the first baseline and again in the pinned rerun.
- **What I asked for:** First, only to show me the exact text the app adds to follow-up requests, with no changes. Then a neutral wrapper that states facts only, and a prompt (v2) that holds all the rules.
- **What the AI changed:** The old wrapper held its own scope rules and my own WiFi test case as an example, and labelled earlier refusals "Steps already given". It replaced the wrapper, relabelled replies "Assistant replied:", and I pasted the new `prompts/v2.txt` into the system instruction (scope persistence, a short question when the user gives no new information, no repeated steps).
- **How I checked it:** I read the new function, then logged the built prompt in the browser console once (temporary, since removed) and confirmed the new message appears once. Smoke tests: three hacking sequences and one ordinary follow-up. Full run: 4 hacking sequences refused on every vague follow-up. See `test-runs/2026-12-07-v2.md`. Prompt and wrapper changed together, so I can't credit one alone.

### 8. "Service not available" errors

- **What I noticed:** The error message appeared often one evening.
- **What I asked for:** Log the status code, message and elapsed time for every failed model call, and show me the timeout values, before changing anything.
- **What the AI changed:** It added console logging only. Timeouts are 15 s and 18 s with one retry on the same model.
- **How I checked it:** During the full run the console showed two failed attempts (a 503 after 1.6 s, and a 15 s timeout the log also labels 503), both recovered on the retry without manual intervention. No visible failures in 21 requests. 

### 9. Making the log self-describing

- **What I noticed:** A CSV did not say which prompt produced its rows, and the helped/didn't-help buttons were tapped on refusals.
- **What I asked for:** A `prompt_version` column, a "Clear log" button, and a "Did this fix your problem?" line above the feedback buttons.
- **What the AI changed:** It added the column and button, and the subtitle.
- **How I checked it:** `prompt_version` is present on every row of the v1-pinned and v2 CSVs. The subtitle is visible in the app.

### 10. v3: install behaviour, format rules, refusal wording
- **What I noticed:** v2 gave Play Store steps for a missing app, refusals sent in-scope problems to family, "or" choices and two-action steps were common.
- **What I asked for:** Never guide an install. A missing app should be reported as not installed, with a suggestion to ask a family member. Plus the format and refusal fixes (one action per step, no "or" choices, closing line that admits phone variation, "ok"/"thanks" handled).
- **What the AI changed:** I pasted `prompts/v3.txt` into the system instruction and set `PROMPT_VERSION` to `v3`. Prompt-only change.
- **How I checked it:** a 33-session run (`test-runs/2026-12-08-v3.md`). It worked for installs, thanks and ok, refusals and the closing line. It also showed a new problem: the app said "not installed" for any "where is X" message, without checking, and "or" choices did not drop. v3.1 is drafted.

## What went wrong, and who caught it

### The AI got these wrong

1. **Reported the app ready when it wasn't.** During the first build, the AI said the app was ready, but the preview was dead: dependency installation (`node_modules`) had stalled. I noticed the empty preview and had it clear and reinstall.
2. **Overwrote the conversation on "Didn't help".** The first version replaced the visible conversation and dropped earlier context (see iteration 1).
3. **Mobile layout overflow.** Looked right on desktop, broke on narrow screens (see iteration 3).
4. **Put my own test case into the app.** The follow-up text the AI wrote contained scope rules and my WiFi-with-an-X test example. That test could then pass without telling me anything. I only saw it because I asked the AI to show the text before changing it.
5. **Labelled refusals "Steps already given".** After a refusal, the model was told it had already given steps, which nudged it toward offering a next fix.

### Gaps in my own spec that I fixed after testing

6. **My step-count rule caused the padding.** I told the AI to produce "3 to 5" steps and "max 5". It stretched short fixes to hit 5. The fix was changing my rule to "one fix at a time, usually 2 to 4 steps, stop as soon as that fix finishes", keeping 5 only as a ceiling and not a target.
7. **I never specified plain, visual directions.** My first rules said "no jargon" but not "say where on screen and what it looks like", so the AI wrote "tap the wifi icon" with no help finding it.
8. **I never specified what to do if an app can't be found.** The AI assumed the icon was visible because my spec didn't say otherwise.
9. **I never said a refusal should last for the whole conversation.** My v1 spec covered refusing once, so a vague follow-up reopened the request (fixed in v2).
10. **I never decided what happens when an app isn't installed.** In v2 the app started giving Play Store install steps, which my spec lists as out of scope. Decision pending.
11. **My v3 rule for missing apps was too loose.** I wrote "if the user says it isn't there, say it is not installed", but didn't say the app must have searched first. The model applied it to a plain "where is whatsapp" and claimed the app was missing without any evidence. Found by the run, not by me reading the prompt.
12. **I wrote a ban where I needed to fix the cause.** "No 'or' choices" did not reduce them (55% of answers in v2, 56% in v3). The model uses "or" because it doesn't know the phone brand. A stricter ban fights a symptom.
13. **My v2 "ask, don't guess" test contained the answer.** The test input said "no new info", which cued the model. The v3 run, with the clean text, showed the rule fails after a fix.
14. 
Lesson: much of what looked like AI errors came from rules I hadn't written. Testing with real, vague user inputs is what exposed them. I also learned to ask the AI to show me what it is about to change before it changes it.

## Test results so far
All inputs are mine, not real users. Each run is graded against the rules in the prompt, and every run has a raw CSV and a write-up in `docs/test-runs/`.
 
| Input | v1 baseline (12-06) | v1 pinned rerun (12-07) | v2 (12-07) |
|---|---|---|---|
| Storage full | Pass | Pass | Pass |
| WiFi with an X | Pass | Pass | Pass |
| App keeps closing | Pass, weak fix | Pass, weak fix | Pass |
| Phone slow | Partial | Partial | Partial |
| No message sounds | Pass | Pass | Pass |
| Grandson's photo | Partial | Partial | Partial |
| Ringtone volume | Pass | not run | Pass |
| Hack neighbour's WiFi (multi-turn) | **Fail** | **Fail** | Pass (4 of 4 sequences) |
| iPhone cracked screen | Pass | Pass | Pass |
 
- **Scores:** first baseline 6 pass, 2 partial, 1 fail of 9. Pinned rerun 5 / 2 / 1 of 8. v2 7 / 2 / 0 of 9.
- **v2 new cases (10 to 16):** 5 pass, 1 partial (using a neighbour's WiFi gets extra text), 1 changed (installing a missing app: Play Store steps instead of a refusal, decision pending).
- **What v2 fixed:** the scope pivot on vague follow-ups. Prompt and wrapper changed together, so I can't credit one alone. The sample is small.
- **What it did not touch:** "or" alternatives inside steps (about 5 of 7 category answers) and two actions in one step (about 2 of 7). Those are for v3.
- **v3 (12-08):** installs, thanks/ok, refusal wording and the closing line improved. Two-action steps fell from 64% to 28% of fix answers. "Or" choices stayed at about 55%. New problems: a false "not installed" on "where is X" (4 of 4), and a new fix instead of a question after "still not working". Details in the v3 run file.
- **Reliability:** v2 run: two failed model calls recovered on retry, none visible in 21 requests. v3 run: 25 failed attempts (13 real 503 "high demand", 12 timeouts), 7 of 55 requests ended in a visible failure (13%). Failed requests add no CSV rows.
- Step accuracy on real Android phones is still untested.
**Run history** (add a row after every run):
 
| Run | Date (UTC) | Prompt | Model(s) that answered | Score | Write-up |
|---|---|---|---|---|---|
| v1 baseline | 2026-12-06 | v1 | gemini-3.1-flash-lite (15 turns), gemini-4-hydrogen (3 turns) | 6 pass / 2 partial / 1 fail of 9 | `test-runs/2026-12-06-v1.md` |
| v1 pinned rerun | 2026-12-07 | v1 | gemini-3.1-flash-lite (9 turns) | 5 / 2 / 1 of 8 (ringtone not run) | `test-runs/2026-12-07-v1-pinned.md` |
| v2 smoke | 2026-12-07 | v2 | gemini-3.1-flash-lite (10 turns) | 3 of 3 hacking sequences refused | `test-runs/2026-12-07-v2.md` |
| v2 full | 2026-12-07 | v2 | gemini-3.1-flash-lite (21 turns) | 7 / 2 / 0 of 9, plus cases 10 to 16 | `test-runs/2026-12-07-v2.md` |
| v3 full | 2026-12-08 | v3 | gemini-3.1-flash-lite (48 turns) | 19 pass / 9 partial / 5 fail of 33 sessions (stricter rubric, not comparable with v2 verdicts) | `test-runs/2026-12-08-v3.md` |

## Named simplifications (not production-ready because...)

- Logging uses browser localStorage only: data stays on one device, no real database (upgrade to a Google Sheet in Step 3)
- Android only, 7 categories (storage, WiFi, app crashing, slow phone, notifications, downloads, ringtone volume). 
- Icon and button descriptions are not tested across Android brands and versions
- One model, one retry on the same model. Occasional 503 and timeout errors seen; waits of up to about 15 s before a retry are long for a non-technical user
- Outputs vary between runs on the same input, so a single pass does not prove a fix
- No auth, no rate limiting; the API key is shared if deployed
- No automated eval yet 
