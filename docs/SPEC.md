# SimpleTaps: Project Spec

Simple solutions to your everyday phone problems.

## Purpose
The user types a tech problem in their own words (possibly frustrated, vague, jargon-free). The app returns one simple fix as a short numbered list of plain-language steps. Users are non-technical people, for example parents and grandparents who currently call a family member for help.

## Scope and output rules: see the prompt file
The scope (Android only, seven categories, out-of-scope handling) and the output rules (one fix at a time, step format, plain words, closing line, forbidden suggestions) live **only** in `prompts/`. Current version in the app: **v3** (`prompts/v3.txt`), tested 2026-12-08. A patch, `prompts/v3.1.txt`, is drafted and untested. Earlier versions: `v1.txt`, `v2.txt`.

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

## Follow-up behaviour (harness)
- Follow-ups carry the full conversation and restate the original problem neutrally. They state facts only and contain no behaviour rules and no test-case examples. All rules live in `prompts/`.
- The wrapper text is versioned in `prompts/harness/`. Current: `follow-up-wrapper-v2.txt`. The wrapper that ran before it is kept as `follow-up-wrapper-before-v2.txt` for the record.
- Every earlier assistant reply in the transcript is labelled "Assistant replied:", including refusals and questions.

## Logging
- Browser localStorage plus a CSV download and a "Clear log" button. Download each run before clearing.
- Fields: `timestamp, session_id, turn, user_text, model_answer, model, prompt_version, feedback`.
- `model` is the model that actually produced the answer. The app uses one model, `gemini-3.1-flash-lite`, with one retry on the same model and no fallback.
- Step 3 adds Google Sheets logging.

## Out of scope for v1
Accounts, voice input, iOS, multiple phone brands.
Installing, downloading or updating apps (decided 2026-12-08): the app never guides this. If an app can't be found, it says the app looks like it is not installed, that installing is outside what the tool does, and suggests asking a family member. Implemented in prompt v3. v3 over-applied it (said "not installed" without searching first), so v3.1 narrows it.

## Working rules for the AI builder
These rules are given to the AI builder at the start of each session by pasting them into the AI Studio chat.
- One change per request. Say what changed and in which files.
- Do not add features or dependencies that were not asked for.
- Do not change the model, timeouts or fallback behaviour unless asked. Report problems you see.
- Never put keys, tokens or webhook URLs in committed code. Use placeholders.
- When you say something is fixed or verified, say how you checked it. If you did not run it, say so.
- Do not call a build ready until the dev server is running and the preview loads.
