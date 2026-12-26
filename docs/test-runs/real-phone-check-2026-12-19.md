# Real-phone check, 2026-12-19 (prompt v3.4)

**Status:** results recorded and reviewed on 2026-12-20. Plan sheet: `real-phone-check.md`. Next: the Samsung-label experiment (`brand-experiment.md`), then v4.

## Phone
| Item | Value |
|---|---|
| Brand and model | Samsung Galaxy F23 |
| Android version | 14 (Samsung's One UI) |
| Language | English |
| Who checked | Me, following each answer literally, step by step |
| Log | `2026-12-19-real-phone-check-raw-log.csv` (13 rows, 12 sessions, 13:14 to 13:45 UTC, all `v3.4`, all `gemini-3.1-flash-lite`) |

One phone, one tester, one Android version. Treat the results as strong evidence for this phone and a sample of one for the rest.

## Results
| # | Input | Verdict | What happened |
|---|---|---|---|
| 1 | `my phone wont connect to wifi` | **Fails** | "Tap **Network & internet**" doesn't exist. This phone has **Connections**, and Wi-Fi is inside it. Searching Settings for "Network and internet" leads to Mobile networks (Network mode, Access Point Names, Network operators), where there is no Wi-Fi. A user would feel stuck |
| 2 | `wifi has an X on it and I cant see my videos` | **Works** | Swipe down, the Wi-Fi picture is there, tap it. Clear and doable |
| 3 | `my wifi keeps disconnecting` | **Fails** | Same missing "Network & internet" and "Internet". Connections has Mobile networks and SIM manager but this order of steps doesn't lead to Wi-Fi. The "Forget" step was never reached, so the risk is **untested** |
| 4 | `my phone is slow` | **Works** | Press and hold the power button, **Restart** appears on screen, tap it |
| 5 | `it says storage is full and I dont know what that means` | **Works with different labels, and risky** | **Storage** isn't in the Settings list. Searching "Storage" finds it under **Device care**. There is no "Free up space", it's **Fix now**. That runs a check ("Two issues need your attention"), recommends uninstalling an app, then **Manage storage** lists Recycle bin, Unused apps, Duplicate files, Large files and App cache. Deleting or uninstalling by mistake can't always be undone |
| 6 | `cant find storage` | **Works** | Settings search box, type "Storage", tap the result. Matches what actually happened in item 5 |
| 7 | `where did my downloaded pdf go` | **Works** | Every step and label matched. Found the file |
| 8 | `my grandson sent a photo, where did it go` | **Works, with a caveat** | Files app, **Downloads** and **Images** both exist. The photo sent through WhatsApp is in **Images**, not Downloads. The answer names Downloads first and offers Images only "if you do not see Downloads" |
| 9 | `cant find settings` | **Works** | Swipe up, search box, type "settings", tap the app |
| 10 | `whatsapp keeps closing by itself` | **Works** | Settings, Apps, WhatsApp, Storage, Clear cache. Every label exists |
| 11 | `I am not getting any message sounds anymore` | **Works with different labels** | Notifications exists, but "App settings" is **App notifications** here. Then a list of apps with switches |
| 12 | `ringtone volume is too low` | **Works with different labels** | **Sound and vibration** exists, but there is no Ring volume slider directly. It is inside the **Ringtone** option, with the volume slider at the top. A non-technical user could stall |
| 13 | `cant find the three dots in whatsapp` | **Works** | Top-right corner |

**Tally of 13:** 7 work, 4 work with different labels (one of them also risky), 2 fail.

## What the pattern says
1. **The answers that worked don't depend on the phone brand:** home-screen search (7, 9), the quick panel (2), the power button (4), the Settings search box (6), and top-level names that happen to match (Apps, Notifications, Sound and vibration).
2. **The answers that failed or stalled all rely on a menu path that is Pixel-specific:** "Network & internet", "Internet", "Free up space", "App settings", "Ring volume" directly under Sound.
3. **The rule from the check sheet is met.** It said 3 or more answers with a label difference that would stop a non-technical person makes the brand fix the v4 priority. Items 1, 3, 5 and 12 qualify, and item 11 is minor.
4. **The Settings search box worked every time it was used on this phone** (item 6, and item 5 found Storage through it). It is a magnifying glass icon on Samsung, and it doesn't need to know the brand. Whether every phone has one is **not confirmed**: Android Central (2021) says almost every Android phone has a search bar at the top of Settings, and Samsung's support page says availability varies by country, language, device model and software version. I found nothing specific for Pixel, Xiaomi, Oppo or Motorola. A weakness seen here: searching for the wrong name ("Network and internet") sends the user to the wrong place, so the name has to be one every brand uses (for example "Wi-Fi").
5. **The model knows some Samsung labels.** Earlier runs gave "Battery and device care" and "Optimize now" for a slow phone. It defaults to Pixel names unless something pushes it elsewhere.
6. **The restart worked on this phone.** The v3.4 wording is verified on one phone, not on others.
7. **Your own suggestion, a warning before deleting, is right.** The Manage storage list offers five kinds of deletions, and the answer says nothing about what they do.

## Still unverified
- **"Forget the network"** (item 3): never reached, so it is still a risk with no evidence either way.
- **The sign-in steps** (case 15), because it needs a network with a login page.
- Other brands (Xiaomi, Oppo, Motorola, Pixel) and other Android versions.

## Decisions after review (2026-12-20) and plan for v4
I reviewed the first proposal point by point. Status: **v4 is not written yet.** A Samsung-label experiment (`brand-experiment.md`) runs first.

1. **Reach Settings options through the Settings search box.** Kept, with wording that fits Samsung's icon ("the magnifying glass picture at the top of Settings") and a check on more brands. I can't confirm every phone has it: see the note under "What the pattern says". If a phone has none, the closing line ("tap 'Didn't help' and tell me what you saw") is the fallback.
2. **Last-button labels: the first proposal is withdrawn.** I proposed describing the button ("the button that frees up space") instead of naming it. For an older person the exact label is easier than working out which button is meant, so the answer should name it. The catch is that a wrong exact label stalls the user ("Free up space" doesn't exist on a Samsung). The fix is knowing the brand, so the brand picker moves up. The experiment decides whether the model gives right labels when told the brand.
3. **Warnings get a red box, not a plain line.** The model writes a line that starts with a fixed marker (for example `⚠ Warning:`) and the app shows any such line as a red box with a caution icon and the word "Warning" (colour alone isn't enough). It is used only for actions that can't be undone: deleting files, uninstalling, forgetting a network. This needs a change in the app as well as the prompt, so the small UX pass is now needed.
4. **Photos someone sent:** Files, then **Images** first, with no "if you do not see Downloads" fallback.
5. **Forget the network: allowed, as a later fix, with a warning.** The first fix for "keeps disconnecting" is the simpler one (Wi-Fi off and on, or a restart). Forget comes only after "Didn't help", in a red warning box ("only do this if you know the password; if not, ask a family member"), and the same answer includes the steps to reconnect.

**Order:** (1) Samsung-label experiment on this phone, (2) write v4 using its result, (3) build the warning style in the app, (4) test v4 on this phone: items 1, 3, 5, 8, 11 and 12 should now work, and items 2, 4, 6, 7, 9, 10 and 13 should not change.

**Sources**
- Android Central, "How to find what you're looking for in the Android settings menu" (2021): https://androidcentral.com/how-find-what-youre-looking-android-settings-menu
- Samsung, "How to use Settings Search on Galaxy devices": https://www.samsung.com/in/support/mobile-devices/how-to-use-settings-search-on-galaxy-devices/
