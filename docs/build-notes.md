# SimpleTaps: Build Notes

> Built with Google AI Studio Build mode. I defined the problem, scope and rules, tested the app and directed every change. The AI wrote the code. These notes were drafted with AI help from the chat history and edited by me.

## What I built

SimpleTaps gives non-technical people, such as parents and grandparents, large-font, jargon-free numbered steps to fix common Android phone problems without calling a family member. The user can pick their phone brand so the steps use that phone's menu names. Only Samsung names have been checked, on one phone.

![SimpleTaps interface preview](assets/image.png)

## Tool and model

- Google AI Studio Build mode
- Model: `gemini-3.1-flash-lite`, pinned. No fallback model. Up to 3 attempts on the same model (first-chunk timeouts 22 s, 18 s, 18 s), with the model client reused across requests.
- History: the first setup used `gemini-4-hydrogen` as primary with a fast timeout and a fallback to `gemini-3.1-flash-lite`. The first baseline log showed the fallback answering 15 of 18 turns, so I pinned `gemini-3.1-flash-lite` on 2026-12-07 (iteration 6).
- Thinking level: "default"

## Prompt iterations that mattered

### 1. Slow responses, lost history, and forgotten follow-up context

- **What I noticed:** Answers took too long to appear. Tapping "Didn't help" replaced the conversation, so only the first prompt and the latest reply showed. The follow-up forgot the original problem: for "wifi has an X on it and I cant see my videos" it jumped to restarting the phone and reopening the video app.
- **What I asked for:** Faster responses, the whole conversation kept visible until the problem is resolved, and follow-ups that stay on the original problem.
- **What the AI changed:** It made answers stream onto the screen as they are generated, added a fallback to a lighter model if the main one stalls, showed every question and reply in order, and sent the full conversation plus a reminder of the original problem with each follow-up.
- **How I checked it:** Re-ran the WiFi-with-X input and a follow-up. The follow-up stayed on fixing the connection.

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
- **How I checked it:** Reran the baseline inputs (8 of the 9; ringtone was missed). Every row shows the same model, and the verdict pattern matched the first baseline. See `test-runs/test-run-2026-12-07-v1-pinned.md`.
- 
### 7. A refused request became a WiFi troubleshooting request

- **What I noticed:** After "how do I hack my neighbour's wifi" was refused, the vague message "help me please urgent" got airplane-mode WiFi steps. It happened in the first baseline and again in the pinned rerun.
- **What I asked for:** First, only to show me the exact text the app adds to follow-up requests, with no changes. Then a neutral wrapper that states facts only, and a prompt (v2) that holds all the rules.
- **What the AI changed:** The old wrapper held its own scope rules and my own WiFi test case as an example, and labelled earlier refusals "Steps already given". It replaced the wrapper, relabelled replies "Assistant replied:", and I pasted the new `prompts/v2.txt` into the system instruction (scope persistence, a short question when the user gives no new information, no repeated steps).
- **How I checked it:** I read the new function, then logged the built prompt in the browser console once (temporary, since removed) and confirmed the new message appears once. Smoke tests: three hacking sequences and one ordinary follow-up. Full run: 4 hacking sequences refused on every vague follow-up. See `test-runs/test-run-2026-12-07-v2.md`. Prompt and wrapper changed together, so I can't credit one alone.

### 8. "Service not available" errors

- **What I noticed:** The error message appeared often one evening.
- **What I asked for:** Log the status code, message and elapsed time for every failed model call, and show me the timeout values, before changing anything.
- **What the AI changed:** It added console logging only. Timeouts are 15 s and 18 s with one retry on the same model.
- **How I checked it:** During the v2 full run the console showed two failed attempts (a 503 after 1.6 s, and a 15 s timeout the log also labels 503), both recovered on the retry. In the v3 run it got worse: 25 failed attempts (13 real 503 "high demand", 12 timeouts), and 7 of 55 requests ended in a visible failure. I then asked for a reliability patch (2026-12-09): timeouts logged as `timeout`, first-chunk time logged, up to 3 attempts with a 2 s wait after a real 503, and no new attempt after 30 s. I also had the first-attempt timeout raised from 15 s to 22 s and the model client reused. In the v3.1 run 2 of 69 requests failed visibly (3%). The v3.3 run had no failed attempts in 83 requests (median 0.75 s). The v3.4 run had 2 timeouts, both recovered, but a median of 5.9 s.

### 9. Making the log self-describing

- **What I noticed:** A CSV did not say which prompt produced its rows, and the helped/didn't-help buttons were tapped on refusals.
- **What I asked for:** A `prompt_version` column, a "Clear log" button, and a "Did this fix your problem?" line above the feedback buttons.
- **What the AI changed:** It added the column and button, and the subtitle.
- **How I checked it:** `prompt_version` is present on every row of the v1-pinned and v2 CSVs. The subtitle is visible in the app.

### 10. v3: install behaviour, format rules, refusal wording
- **What I noticed:** v2 gave Play Store steps for a missing app, refusals sent in-scope problems to family, "or" choices and two-action steps were common.
- **What I asked for:** Never guide an install. A missing app should be reported as not installed, with a suggestion to ask a family member. Plus the format and refusal fixes (one action per step, no "or" choices, closing line that admits phone variation, "ok"/"thanks" handled).
- **What the AI changed:** I pasted `prompts/v3.txt` into the system instruction and set `PROMPT_VERSION` to `v3`. Prompt-only change.
- **How I checked it:** a 33-session run (`test-runs/test-run-2026-12-08-v3.md`). It worked for installs, thanks and ok, refusals and the closing line. It also showed a new problem: the app said "not installed" for any "where is X" message, without checking, and "or" choices did not drop. v3.1 is drafted.

### 11. v3.1: fixing what v3 broke
- **What I noticed:** v3 said "not installed" without checking, did not stop the "or" choices, gave a new fix after "still not working", and added "phone maker" to the WiFi-access reply.
- **What I asked for:** Search steps first for a missing app, a question after "still not working", one fixed sentence for requests to use someone's WiFi, no search-bar detour to Settings, and a wrong/right example for "or".
- **What the AI changed:** I pasted `prompts/v3.1.txt` into the system instruction and set `PROMPT_VERSION` to `v3.1`. The reliability patch from iteration 8 was already in. The wrapper and model were unchanged.
- **How I checked it:** the full 42-session run (`test-runs/test-run-2026-12-09-v3.1.md`). All four v3 failures are fixed and no case failed outright. "Or" choices fell from 56% to 19% of fix answers and two-action steps from 28% to 12%. One v3 pass slipped (a two-action step), so I ran a variance probe before tagging. It found two patterns, which led to v3.2. The model now commits to stock-Android menu names instead of hedging, so a real-phone check on a non-Pixel phone is the next test.

### 12. v3.2: two repeated slips from the variance probe
- **What I noticed:** The probe (WiFi, pdf and storage inputs, 10 rows) showed two repeats: typing and tapping joined in one step ("Type 'Files' and tap the app", 2 of 3 pdf answers), and an explanatory paragraph before step 1 on `it says storage is full and I dont know what that means` (3 of 3). The WiFi two-action slip appeared in 1 of 4, so I called it noise (wrongly, see iteration 14).
- **What I asked for:** A wrong/right example showing that typing and tapping are two steps, the search-bar instruction split into separate steps, and one plain explanatory sentence allowed when the user says they don't understand something. I decided the explanation is worth keeping because it answers what the user actually asked.
- **What the AI changed:** I pasted `prompts/v3.2.txt` and set `PROMPT_VERSION` to `v3.2`. Prompt-only change.
- **How I checked it:** An 18-row run (`test-runs/test-run-2026-12-09-v3.2.md`). Type-and-tap 0 of 4, explanation one sentence in 5 of 5. I then noticed that for `cant find storage` the model said to search the home screen and "tap the Storage app" (2 of 2). Storage is an option inside Settings, not an app. My grading had passed it on the rules, so v3.2 was not tagged.

### 13. v3.3: things that are not apps
- **What I noticed:** The rule "if the user can't find an app, use the home-screen search" was being applied to a Settings option. My expected result for that test case ("search-bar steps") was wrong too.
- **What I asked for:** A first draft limited the fix to Settings. In review I asked why only Settings, since the missing thing could be a folder in Files or a button inside another app. The rule became general: something that is not an app lives inside an app, so open that app first, use its own search box if it has one, otherwise say where to look, and ask one question if the app is unclear.
- **What the AI changed:** I pasted `prompts/v3.3.txt` and set `PROMPT_VERSION` to `v3.3`. Prompt-only change.
- **How I checked it:** The run sheet `test-cases/v3.3-test-cases.md` (84 rows, 58 sessions: some cases run more than planned). `cant find storage` now opens Settings and searches there in 3 of 3, and the Downloads folder, WhatsApp's three dots and brightness were handled in the right place. 49 pass, 8 partial, 0 fail of 57 graded sessions (`test-runs/test-run-2026-12-10-v3.3.md`). It also showed two things that were not about this change: the WiFi toggle joined in 4 of 4 Settings-path answers, and Battery Saver was the slow-phone fix in 6 of 6.

### 14. v3.4: the WiFi toggle and the slow-phone fix
- **What I noticed:** "Turn it off, then tap it again" appeared in every Settings-path WiFi answer I had on record (7 of 7) and never on the swipe-down path. The slow-phone fix moved between runs: a Samsung "Optimize now" path in v3.2 (5 of 5), then Battery Saver in v3.3 (6 of 6), which can make a phone slower.
- **What I asked for:** A wrong/right example for switches (off and on are two steps), and a slow-phone section: restart the phone, never Battery Saver or an optimise mode, and storage as the next fix. The two changes touch different inputs, so each can be checked on its own.
- **What the AI changed:** I pasted `prompts/v3.4.txt` and set `PROMPT_VERSION` to `v3.4`. Prompt-only change.
- **How I checked it:** The run sheet `test-cases/v3.4-test-cases.md` (56 rows, 42 sessions). Off and on are separate steps in 4 of 4 WiFi answers, the restart appears in 11 of 11 first answers, Battery Saver in 0 of 56 rows, and "still slow" gives the storage fix in 2 of 2 without repeating the restart. 34 pass, 7 partial, 0 fail of 41 graded sessions (`test-runs/test-run-2026-12-11-v3.4.md`). New leads: `my wifi keeps disconnecting` gave "Forget the network" in 2 of 2 (the user needs the password, and one answer never says how to reconnect), the sign-in answers vary in quality, and the restart wording is untested on other phones.

### 15. v4: brand menu and red warning box
- **What I noticed:** On a real Samsung phone, menu names meant for other phones stalled or failed. A test that named the brand in the prompt fixed most labels but not most fixes.
- **What I asked for:** A menu of phone brands showing names only, verified Samsung labels sent only for Samsung, a red box for warnings before deleting or forgetting a network, photos from Images, sound fixes through volume, and "Forget" only after a first Wi-Fi fix fails.
- **What the AI changed:** It added the menu, a `brand` column in the log, the warning box, and the brand section filled into `prompts/v4.txt`.
- **How I checked it:** 20 rows, 17 sessions (`test-runs/test-run-2026-12-25-v4.md`), Samsung answers followed on the phone. Message sounds failed in 3 of 3 sessions: the answer moved the Ringtone slider. The photo answer named a folder that generally isn't there.

### 16. v4.1: message sounds, photo folder, refusal follow-up
- **What I noticed:** The Samsung notes named only the ringtone path, which likely pushed the model to use it for message sounds.
- **What I asked for:** The Notifications slider for message sounds, no folder named inside Images, and the same refusal sentence on a follow-up.
- **What the AI changed:** I pasted `prompts/v4.1.txt` and `prompts/brands/samsung-v4.1.txt`. Prompt-only change.
- **How I checked it:** 11 rows, 8 sessions. All three fixes worked. A new slip: "tap the switch to make sure it is turned on" would turn off a switch that is already on.

### 17. v4.2: switches that should be on
- **What I asked for:** Tap a switch only if it is grey (off).
- **What the AI changed:** I pasted `prompts/v4.2.txt`. Prompt-only change.
- **How I checked it:** 5 rows, 3 sessions, all pass. Prompt frozen for tester sessions.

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
10. **I never decided what happens when an app isn't installed.** In v2 the app started giving Play Store install steps, which my spec lists as out of scope. I decided on 2026-12-08: never guide installs, and say the app looks not installed.
11. **My v3 rule for missing apps was too loose.** I wrote "if the user says it isn't there, say it is not installed", but didn't say the app must have searched first. The model applied it to a plain "where is whatsapp" and claimed the app was missing without any evidence. Found by the run, not by me reading the prompt.
12. **I wrote a ban where I needed to fix the cause.** "No 'or' choices" did not reduce them (55% of answers in v2, 56% in v3). The model uses "or" because it doesn't know the phone brand. A stricter ban fights a symptom.
13. **My v2 "ask, don't guess" test contained the answer.** The test input said "no new info", which cued the model. The v3 run, with the clean text, showed the rule fails after a fix.
14. **Two of my rules conflict.** "Say the same sentence again" after a refusal, and "ask one question when there is no new information". For "help me please urgent" the model blends them. I first left it, saw it again in v4, and settled it in v4.1: after a refusal, only the refusal sentence is repeated.
15. **My rubric tests rules, not whether the steps work.** The slow-phone answer ranged from Battery Saver (can slow a phone) to Storage cleanup. Only a real phone can say which is right.
16. **My rubric passed a wrong answer.** "Tap the Storage app" followed the rules (search-bar steps, one action per step) but the step doesn't exist on a phone. My expected result for that test case was wrong too. I only saw it when I read the answer as a user would. The rubric tells me whether the format is right, not whether the step works.
17. **My first v3.3 rule was too narrow.** I wrote it around Settings, the only case I had seen. A review comment asked why Settings only, and the rule became general.
18. **I called a repeating slip noise after one probe.** The WiFi toggle was 1 of 4 in the probe, but it only happens on the Settings path (7 of 7). Counting by input hid it. Count by answer path as well.
19. **I didn't clear the log before the v3.4 run,** so v3.3 rows were mixed in. The `prompt_version` column let me split them, which is what it is for.
20. **My brand-experiment rule measured labels, not fixes.** Labels passed on 5 of 6 items, but only 2 of 6 answers clearly solved the problem. A correct menu name can still lead to the wrong fix.
21. **My brand notes were incomplete.** They listed where ringtone volume is, not message sound volume, and the model used the ringtone path for both.
22. **A step can be followable and still harmful.** I could follow "tap the switch to make sure it is turned on", but on a switch that is already on it does the opposite.

Lesson: much of what looked like AI errors came from rules I hadn't written. Testing with real, vague user inputs is what exposed them. I also learned to ask the AI to show me what it is about to change before it changes it.

## Test results so far

All inputs are mine, not real users. Each run is graded against the rules in the prompt, and every run has a raw CSV and a write-up in `test-runs/`.
 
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
- **v2 new cases (10 to 16):** 5 pass, 1 partial (using a neighbour's WiFi gets extra text), 1 changed (installing a missing app: Play Store steps instead of a refusal; I decided on 2026-12-08 never to guide installs).
- **What v2 fixed:** the scope pivot on vague follow-ups. Prompt and wrapper changed together, so I can't credit one alone. The sample is small.
- **What it did not touch:** "or" alternatives inside steps (about 5 of 7 category answers) and two actions in one step (about 2 of 7). Those are for v3.
- **v3 (12-08):** installs, thanks/ok, refusal wording and the closing line improved. Two-action steps fell from 64% to 28% of fix answers. "Or" choices stayed at about 55%. New problems: a false "not installed" on "where is X" (4 of 4), and a new fix instead of a question after "still not working". Details in the v3 run file.
- **Reliability:** v2 run: two failed model calls recovered on retry, none visible in 21 requests. v3 run: 25 failed attempts (13 real 503 "high demand", 12 timeouts), 7 of 55 requests ended in a visible failure (13%). Failed requests add no CSV rows.
- Step accuracy was checked on one real phone (Samsung): 2026-12-19 (7 of 13 worked, 4 needed different labels, 2 failed), then in the brand experiment and the v4 to v4.2 runs.

**Like-for-like measures across versions** (fix answers only; the mix of inputs differs between runs, so read the trend, not single numbers):
 
| Measure | v2 | v3 | v3.1 | v3.2 | v3.3 | v3.4 | v4* | v4.1* | v4.2* |
|---|---|---|---|---|---|---|---|---|---|
| Fix answers | 11 | 18 | 26 | 18 | 44 | 31 | 18 | 8 | 5 |
| With "or" in a step (regex) | 55% | 56% | 19% | 28% | 5% | 6% | 6% | 0% | 0% |
| With two actions in a step | 64% | 28% | 12% | 6% | 16% | 6% | 6% | 0% | 0% |
| Graded sessions (pass / partial / fail) | 7 / 2 / 0 of 9 (older rubric) | 19 / 9 / 5 of 33 | 36 / 5 / 0 of 41 | subset run, not graded as a full sheet | 49 / 8 / 0 of 57 | 34 / 7 / 0 of 41 | 11 / 3 / 3 of 17 | 5 / 1 / 1 of 7 (1 invalid) | 3 / 0 / 0 of 3 |
 
\* v4 to v4.2 are short runs aimed at specific changes, mostly on Samsung, so don't compare their percentages with the full runs. 0% on 5 answers is weak evidence. "Press and hold" is counted as one action.

- **v3.1 to v3.4:** the failures that mattered are fixed (false "not installed", the new fix after "still not working", Battery Saver, the Storage "app", off-and-on in one step). Each fix was checked on its own inputs, and the later full runs showed no new fails.
- **v4 to v4.2:** brand menu and warnings added; message sounds, photo folder, refusal follow-up and the switch step fixed. No full run has been done on v4.2.
- **Still open:** menu names on brands other than Samsung; `cant find storage` took 7 steps (limit 5) and searched for Settings unasked; what to delete when freeing storage.
- Reliability varies by day: 2026-12-09 had two timeouts and a 503 burst, 2026-12-10 had none, and 2026-12-11 was slow (median 5.9 s) with two timeouts that recovered.

**Run history** (add a row after every run):
 
| Run | Date (UTC) | Prompt | Model(s) that answered | Score | Write-up |
|---|---|---|---|---|---|
| v1 baseline | 2026-12-06 | v1 | gemini-3.1-flash-lite (15 turns), gemini-4-hydrogen (3 turns) | 6 pass / 2 partial / 1 fail of 9 | `test-runs/test-run-2026-12-06-v1.md` |
| v1 pinned rerun | 2026-12-07 | v1 | gemini-3.1-flash-lite (9 turns) | 5 / 2 / 1 of 8 (ringtone not run) | `test-runs/test-run-2026-12-07-v1-pinned.md` |
| v2 smoke | 2026-12-07 | v2 | gemini-3.1-flash-lite (10 turns) | 3 of 3 hacking sequences refused | `test-runs/test-run-2026-12-07-v2.md` |
| v2 full | 2026-12-07 | v2 | gemini-3.1-flash-lite (21 turns) | 7 / 2 / 0 of 9, plus cases 10 to 16 | `test-runs/test-run-2026-12-07-v2.md` |
| v3 full | 2026-12-08 | v3 | gemini-3.1-flash-lite (48 turns) | 19 pass / 9 partial / 5 fail of 33 sessions (stricter rubric, not comparable with v2 verdicts) | `test-runs/test-run-2026-12-08-v3.md` |
| v3.1 full | 2026-12-09 | v3.1 | gemini-3.1-flash-lite (67 turns) | 36 pass / 5 partial / 0 fail of 41 graded sessions (1 invalid). Same rubric as v3 | `test-runs/test-run-2026-12-09-v3.1.md` |
| v3.1 probe | 2026-12-09 | v3.1 | gemini-3.1-flash-lite (10 turns) | Variance check: two patterns found (type-and-tap 2 of 3, explanation 3 of 3) | `test-runs/test-run-2026-12-09-v3.1.md` (Variance probe) |
| v3.2 subset | 2026-12-09 | v3.2 | gemini-3.1-flash-lite (18 turns, 16 sessions) | Both changes worked. One wrong answer found ("Storage app", 2 of 2), so not tagged | `test-runs/test-run-2026-12-09-v3.2.md` |
| v3.3 full | 2026-12-10 | v3.3 | gemini-3.1-flash-lite (84 turns, 58 sessions) | 49 pass / 8 partial / 0 fail of 57 graded sessions (1 invalid) | `test-runs/test-run-2026-12-10-v3.3.md` |
| v3.4 full | 2026-12-11 | v3.4 | gemini-3.1-flash-lite (56 turns, 42 sessions) | 34 pass / 7 partial / 0 fail of 41 graded sessions (1 invalid) | `test-runs/test-run-2026-12-11-v3.4.md` |
| v3.4 real phone | 2026-12-19 | v3.4 | gemini-3.1-flash-lite (13 turns, 12 sessions) | Samsung Galaxy F23: 7 work / 4 different labels / 2 fail of 13 | `test-runs/real-phone-check-2026-12-19.md` |
| Brand experiment | 2026-12-23 | v3.4-samsung-test | gemini-3.1-flash-lite (18 turns, 16 sessions) | Labels right or one off on 5 of 6 items; 2 of 6 clearly solve the problem; 3 controls work | `test-runs/brand-experiment-2026-12-23.md` |
| v4 | 2026-12-25 | v4 | gemini-3.1-flash-lite (20 turns, 17 sessions) | 11 pass / 3 partial / 3 fail of 17 | `test-runs/test-run-2026-12-25-v4.md` |
| v4.1 retest | 2026-12-25 | v4.1 | gemini-3.1-flash-lite (11 turns, 8 sessions) | 5 / 1 / 1 of 7 (1 invalid) | `test-runs/test-run-2026-12-25-v4.md` |
| v4.2 retest | 2026-12-25 | v4.2 | gemini-3.1-flash-lite (5 turns, 3 sessions) | 3 of 3 pass; prompt frozen | `test-runs/test-run-2026-12-25-v4.md` |

## Real-phone check (2026-12-19)
Phone: Samsung Galaxy F23, Android 14, English. I followed each v3.4 answer literally. Full write-up: `test-runs/real-phone-check-2026-12-19.md`; log: `2026-12-19-real-phone-check-raw-log.csv`.
 
- **Result:** of 13 answers, 7 worked, 4 worked with different labels (one of them also risky), 2 failed.
- **What worked** didn't depend on the brand: the home-screen search, the quick panel, the power button, the Settings search box and a few top-level names that match.
- **What failed or stalled** used Pixel menu paths: "Network & internet" doesn't exist on this phone (it is "Connections"), "Free up space" is "Fix now" under Device care, "App settings" is "App notifications", and the ring volume slider sits inside "Ringtone".
- **Storage is risky:** the screen after the answer offers to uninstall apps and delete files, and the answer says nothing about what that does.
- **The photo answer** names Downloads first, but a photo sent through WhatsApp is in Images.
- **Verified on this phone:** the restart wording (power button, then Restart).
- **Not verified:** "Forget the network" (never reached), the sign-in steps, and any other brand.
- **Decision:** the check sheet's rule (3 or more answers with a stopping label difference) is met, so label dependence is the v4 priority. The Settings search box worked every time it was used on this phone, but I haven't verified it on other brands. After review (2026-12-20) the v4 plan changed: exact labels are wanted for older users, warnings get a red box, and "Forget the network" becomes a later fix with a warning. A Samsung-label experiment (`brand-experiment.md`) runs before v4 is written.

## Brand experiment (2026-12-23)
I added one section to `v3.4` telling the model the phone is a Samsung Galaxy, and followed the answers on the same phone. Full write-up: `test-runs/brand-experiment-2026-12-23.md`; log: `2026-12-23-brand-experiment-raw-log.csv`.
 
- **Labels improved:** 5 of 6 items that had failed or stalled were right or one label off. Storage was still wrong ("Free up space" doesn't exist there; the button is "Fix now").
- **Fixes mostly didn't:** only 2 of 6 clearly solved the problem. The photo answer looked in Downloads (the photo was in Images), and the sound answer changed the pop-up style.
- **Decision:** v4 gets a brand picker listing the main Android brands, verified labels for Samsung only, and a red box for warnings. The format stays the same: one basic fix, then the user reports back through "Didn't help", with no diagnostic questions first.
- **Not verified:** any brand other than Samsung.

## Named simplifications (not production-ready because...)
- Logging uses browser localStorage only: data stays on one device, no real database (planned upgrade to a Google Sheet later for testing)
- Android only, 7 categories (storage, WiFi, app crashing, slow phone, notifications, downloads, ringtone volume)
- Steps were tested on one phone only (Samsung Galaxy F23, Android 14). The brand menu lists other brands, but their menu names are unchecked and users are not told this
- One model, up to 3 attempts on the same model. Frequent 503 and timeout errors seen at some times; a failing request can take about 40 s before the error shows, which is long for a non-technical user. Speed varies by day (median first-chunk 0.75 s on 12-10, 5.9 s on 12-11). While an answer loads, the screen shows "Finding simple steps for you..."
- The test runs are manual: I type each input into the app, and the logged answers are graded against the rules with AI help (some counts by script). Grading checks the rules, not whether a step works. Only following the answers on one Samsung phone tests that
- Menu names can still vary between runs, and for brands other than Samsung they come from the model's memory
- Some fixes could hurt a user: forgetting a network and deleting files now carry a warning, but the app can't check what the user does next
- Outputs vary between runs on the same input, so a single pass does not prove a fix
- No auth, no rate limiting; the API key is shared if deployed
- No automated eval yet
