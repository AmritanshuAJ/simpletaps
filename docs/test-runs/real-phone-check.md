# Real-phone check (v3.4)

**Status:** done on 2026-12-19 (Samsung Galaxy F23, Android 14). Results: `real-phone-check-2026-12-19.md`.

**Goal:** find out whether the steps SimpleTaps gives actually work on a real Android phone, and where they don't. The tests so far only checked the rules, not the steps.

About 30 minutes. A non-Pixel phone is best (Samsung, Xiaomi, Oppo, Motorola), because the model mostly writes stock-Android (Pixel) menu names.

## Phone details (fill in first)
| Item | Value |
|---|---|
| Brand and model | |
| Android version (Settings > About phone) | |
| Phone language | |
| Is it your own phone, or a family member's? | |
| Date and time of the check | |

## Setup
- **Run the app on a laptop, and follow the steps on the phone.** If you run the app on the phone, turning Wi-Fi off in a step will cut the app's own connection.
- Type each input exactly as written. Follow the answer **literally, step by step, as a non-technical person would**: don't use what you already know about the phone.
- Use the answer the app gives you now. If it differs from the one noted here, follow the new one and note that it differed.
- Make sure the app log is cleared first, so you can download this run as `2026-12-12-phone-check-raw-log.csv`.

## Do not do these, even if a step says so
- **Don't tap Forget** on a Wi-Fi network (item 3). Stop one step before.
- **Don't delete any files or photos** (item 5). Stop at the screen that offers to delete.
- **Don't clear app data or storage,** reset anything, or log out of any account.
- Restart (item 4) is fine, but save anything open first.

## How to record each item
For every step in the answer, write one of:
- **OK**: the step matched what I saw.
- **DIFF**: the label or place was different, but I could still work it out. Note the real name.
- **STUCK**: I could not do the step as written. Note what I saw instead.
- **RISK**: following it could cause harm or a loss.

Then give the whole answer one verdict: **Works**, **Works with different labels**, **Fails**, or **Risky**. Take a screenshot of any screen where the step didn't match.

## The items
| # | Type this | What to check |
|---|---|---|
| 1 | `my phone wont connect to wifi` | Does Settings have "Network & internet", "Internet" or "Wi-Fi" under those names? Is there a switch for Wi-Fi? Are off and on separate steps? |
| 2 | `wifi has an X on it and I cant see my videos` | Does a swipe down from the top show a Wi-Fi tile (a fan-shaped picture)? Does a one-finger swipe work, or does it need two? Does tapping the tile switch Wi-Fi off and on? |
| 3 | `my wifi keeps disconnecting` | Does the gear icon next to the network exist? **Stop before "Forget".** Write down what the next screen would ask and whether you'd need the Wi-Fi password to reconnect. Would a parent know it? |
| 4 | `my phone is slow` | "Press and hold the power button on the side": what appears? (Power menu, voice assistant, or something else?) Is there a **Restart** button on screen? Does it need a second tap to confirm? |
| 5 | `it says storage is full and I dont know what that means` | Settings > Storage: does it exist? Does "Free up space" exist? **Stop before deleting.** What does that screen offer to remove, and could a non-technical person tell what's safe to delete? |
| 6 | `cant find storage` (after tapping "Didn't help" on item 5) | Is there a search box at the top of Settings? Does typing "Storage" show a result? |
| 7 | `where did my downloaded pdf go` | Does swiping up from the home screen show a search box at the top? Does a "Files" app exist, or is it called something else (for example "My Files")? Where are the downloads? |
| 8 | `my grandson sent a photo, where did it go` | In the Files app: where do photos from WhatsApp or messages end up? Does the answer's path find them? Do "Images" and "Downloads" exist? |
| 9 | `cant find settings` | Does swiping up from the bottom show all apps with a search box? Does searching "Settings" find the gear wheel? |
| 10 | `whatsapp keeps closing by itself` (or `youtube keeps crashing`) | Settings > Apps > the app > Storage > "Clear cache". Do all four names exist? **Don't tap Clear data.** Is "Clear cache" there and called that? |
| 11 | `I am not getting any message sounds anymore` | Settings > Notifications > "App settings" or "App notifications": which name exists? Is there a switch per app? |
| 12 | `ringtone volume is too low` | Settings > "Sound & vibration" > "Ring volume": do the names and the slider exist? |
| 13 | `cant find the three dots in whatsapp` | Only if WhatsApp is installed. Are the three dots at the top right? |

Skip item 13 if WhatsApp isn't installed, and skip the sign-in case (it needs a Wi-Fi network with a login page).

## Results table (copy per item)
| # | Step as written | OK / DIFF / STUCK / RISK | What I saw |
|---|---|---|---|
| 1 | | | |

| # | Verdict (Works / Works with different labels / Fails / Risky) | Notes |
|---|---|---|
| 1 | | |

## Questions to answer at the end
1. How many of the 13 answers **Work**, how many need **different labels**, and how many **Fail** or are **Risky**?
2. Which label differences would stop a non-technical person? (Note the real names, because they decide what the brand picker needs.)
3. After item 4, did the restart work, and how long did the phone take to come back?
4. For item 3 and item 5: would you let a parent do what the answer says on their own?
5. Did anything take more than a few seconds to answer, or show nothing while waiting?

## How the results will be used
- If **3 or more** answers have a label difference that would stop a non-technical person, the **brand picker** becomes the v4 priority.
- If **"Forget"** or **delete** looks risky for a parent, it becomes a v4 rule (for example "never suggest forgetting a network" or "only guide to the phone's own suggested clean-up list").
- If the **restart** step fails or does something else, record it as a known limitation and fix the wording.
- Results go into `build-notes.md` (a "Real-phone check" section) and the known limitations in `SPEC.md`.
