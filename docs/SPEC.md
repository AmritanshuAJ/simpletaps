# SimpleTaps: Project Spec

Simple solutions to your everyday phone problems.

## Purpose
The user types a tech problem in their own words (possibly frustrated, vague, jargon-free). The app returns one simple fix as a short numbered list of plain-language steps. Users are non-technical people, for example parents and grandparents who currently call a family member for help.

## Scope and output rules: see the prompt file
The scope (Android only, seven categories, out-of-scope handling) and the output rules (one fix at a time, step format, plain words, closing line, forbidden suggestions) live **only** in `prompts/`. Current version in the app: **v3.4** (`prompts/v3.4.txt`), run 2026-12-11, no fails (tag `v3.4` in GitHub once created). Earlier versions: `v1.txt`, `v2.txt`, `v3.txt`, `v3.1.txt`, `v3.2.txt`, `v3.3.txt`. Prompt tuning paused at v3.4 for the real-phone check. That check (2026-12-19) found label mismatches, so a v4 is planned in `test-runs/real-phone-check-2026-12-19.md`. A Samsung-label experiment followed on 2026-12-23 (`test-runs/brand-experiment-2026-12-23.md`); its line was a test only and is not part of v3.4.

- These are the parts that change as I talk to Google AI Studio, so they are not copied here. A copy would drift out of date.
- The text in `server.ts` must match the current prompt file exactly.
- To change them: create `prompts/vN+1.txt`, update `server.ts` and the `PROMPT_VERSION` constant, rerun the tests (`docs/test-runs/`), and add a row to the run history.

## UI requirements
- One text box and one big "Help me" button.
- Answer shown as a numbered list, in large readable text (at least 20px), high contrast, usable on a narrow phone screen.
- Two buttons under the answer: "This helped" and "Didn't help". A line above them asks "Did this fix your problem?". The helped metric is still unreliable, see the v1 and v2 test runs.
- A "New question" button.
- The full conversation stays visible in order until the problem is marked solved or a new question starts.
- A "Download log" button.
- Name shown as plain text at the top, no logo.

### Planned before testers (not built yet)
- A plain "Working on it..." line while waiting. First-chunk time was a median of 0.75 s on 2026-12-10 but 5.9 s on 2026-12-11, and a failed request can take about 40 s.
- An error message that says what to do next.
- "Download log" and "Clear log" hidden from testers.
- Large text, high contrast and big tap targets checked at phone width.
- One-tap phone-brand picker, sent with every request (decided 2026-12-23): Samsung, Google Pixel, Xiaomi / Redmi / POCO, Vivo, Oppo, Realme, OnePlus, Motorola, Nothing / CMF, Other / Not sure. "Other / Not sure" sends no brand. The app shows brand names only. Which brands are checked is recorded here, not shown to users: **checked:** Samsung (one phone, Galaxy F23, Android 14); **not checked:** all the others.
- Warnings shown in a red box with a caution mark and the word "Warning".

## Follow-up behaviour (harness)
- Follow-ups carry the full conversation and restate the original problem neutrally. They state facts only and contain no behaviour rules and no test-case examples. All rules live in `prompts/`.
- The wrapper text is versioned in `prompts/harness/`. Current: `follow-up-wrapper-v2.txt`. The wrapper that ran before it is kept as `follow-up-wrapper-before-v2.txt` for the record.
- Every earlier assistant reply in the transcript is labelled "Assistant replied:", including refusals and questions.

## Logging
- Browser localStorage plus a CSV download and a "Clear log" button. Download each run before clearing.
- Fields: `timestamp, session_id, turn, user_text, model_answer, model, prompt_version, feedback`. A log that wasn't cleared can be split by `prompt_version` (this happened before the v3.4 run).
- `model` is the model that actually produced the answer. The app uses one model, `gemini-3.1-flash-lite`, with up to 3 attempts on the same model (first-chunk timeouts 22 s, 18 s, 18 s), a 2 s wait after a real 503, no new attempt once 30 s have passed, and no fallback. Failed model calls are logged to the console with status `timeout` or `503`; first-chunk time is logged for successful calls.
- Step 3 adds Google Sheets logging.

## Out of scope for v1
Accounts, voice input, iOS. Brand-specific menu names for brands other than Samsung are not verified.
Installing, downloading or updating apps (decided 2026-12-08): the app never guides this. If an app can't be found, it says the app looks like it is not installed, that installing is outside what the tool does, and suggests asking a family member. Implemented in prompt v3. v3 over-applied it (said "not installed" without searching first), so v3.1 narrowed it, and the 2026-12-09 run confirmed the fix.

## Known limitations (v3.4)
- **Phone brands.** Confirmed on a Samsung Galaxy F23 (Android 14): 7 of 13 answers worked, 4 needed different labels and 2 failed ("Network & internet" doesn't exist there, it is "Connections"). The answers that worked don't rely on the brand. The Settings search box worked here and is likely common, but it is unverified on other brands. In the Samsung-label experiment (2026-12-23), naming the brand made labels right or one off for 5 of 6 items, but only 2 of 6 fixes clearly solved the problem, and the storage labels were still wrong.
- **Restart steps** ("press and hold the power button") worked on the Samsung Galaxy F23 and are untested on other phones.
- **Fixes that can hurt:** `my wifi keeps disconnecting` gave "Forget the network" in 3 of 3 runs (needs the Wi-Fi password; never reached on the real phone because an earlier step failed). On the Samsung, the storage screen offers to uninstall apps and delete files and the answer gives no warning. Both are v4 candidates.
- **Step accuracy:** the test rubric checks the rules, not whether a step works. It was checked on one real phone only (above). Other brands are untested.
- Small recurring slips: an "or" choice in a step (case 6), "find X and tap", the sign-in steps vary in quality, and a vague message after a refusal gets a list of what the tool can do.

## Working rules for the AI builder
These rules are given to the AI builder at the start of each session by pasting them into the AI Studio chat.
- One change per request. Say what changed and in which files.
- Do not add features or dependencies that were not asked for.
- Do not change the model, timeouts or fallback behaviour unless asked. Report problems you see.
- Never put keys, tokens or webhook URLs in committed code. Use placeholders.
- When you say something is fixed or verified, say how you checked it. If you did not run it, say so.
- Do not call a build ready until the dev server is running and the preview loads.
- Do not add features or dependencies that were not asked for.
- Do not change the model, timeouts or fallback behaviour unless asked. Report problems you see.
- Never put keys, tokens or webhook URLs in committed code. Use placeholders.
- When you say something is fixed or verified, say how you checked it. If you did not run it, say so.
- Do not call a build ready until the dev server is running and the preview loads.
