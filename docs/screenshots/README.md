# Screenshots

This folder holds the README's screenshots. **Every screenshot is a genuine capture of Orbitly running on a physical Android phone in Expo Go.** None is a mock-up, an edited image or an emulator capture. The files are the original JPGs from the phone, unedited.

## Status

All six required screenshots were captured on 16 Dec 2026 and inspected. Each is a valid JPEG at 1080 × 2400, and all six are shown in the main README's Screenshots section.

| # | Screen | File | What it shows (checked against the image) | Required state |
|---|---|---|---|---|
| 1 | Login | `login.jpg` | Signed out, empty fields; the Orbitly emblem, "Explore Beyond the Ordinary.", the demo-account hint, the Sign in button and "Create an account" | ✅ Matches |
| 2 | Home | `home.jpg` | Online. "Hello, Emily", the Astronomy Picture of the Day card ("Filaments on the Rotating Sun") with its image, and the "Space news" heading at the bottom; no offline banner | ⚠️ Mostly: the news cards themselves start just below the visible area |
| 3 | Details | `details.jpg` | A news article ("NASA Sets Coverage for Crew-13 Dragon Space Station Relocation"): image, "News · NASA", date, author, summary, and the heart | ⚠️ Mostly: the heart is the outline (not saved), not the filled state requested |
| 4 | Favourites | `favourites.jpg` | "2 saved items · newest first": a news article and the Astronomy Picture of the Day, both with filled hearts | ✅ Matches |
| 5 | Offline Home | `offline-home.jpg` | Airplane mode (icon in the status bar), the banner "You're offline — showing saved content" above Home, and the picture of the day still shown | ⚠️ Partly: the "Saved … · Last updated …" label isn't visible (see note) |
| 6 | Profile | `profile.jpg` | Avatar, "Emily Johnson", @emilys, username, email and the Log out button | ✅ Matches |

**Note on `offline-home.jpg`:** airplane mode was turned on while the app was open, so the content already loaded stayed in memory and is shown as live data.
- The "Saved picture · Last updated …" label appears, between the section heading and the card, only when the app shows the **saved** list. For example, after Orbitly is closed and reopened offline.
- This screenshot therefore shows the offline banner and content staying available, but not the cold-start saved-list state.
- The README caption says so, and doesn't claim otherwise.

## Optional recaptures

These are not required, but they would match the original brief more closely:

- **`offline-home.jpg`, cold-start state:**
  1. Load Home online and wait for the images.
  2. Turn on airplane mode.
  3. Close Orbitly completely (swipe it away from recent apps).
  4. Reopen it, still in airplane mode.
  5. Capture once "Saved picture · Last updated …" and "Saved news · Last updated …" are visible.
  - Expo Go loads the app's JavaScript from the computer, so if it can't start in airplane mode, keep Wi-Fi on and unplug the router's internet connection instead.
- **`details.jpg`:** tap the heart on Details once so it fills, then capture.
- **`home.jpg`:** scroll slightly so the first news card is visible under the "Space news" heading.

## How to capture or replace a screenshot

1. On the computer, run `npm start`, with the phone on the same Wi-Fi. Open the project in **Expo Go**.
   - The installed APK (T45) works too, and doesn't need the computer.
2. Sign in with the public demo account **`emilys` / `emilyspass`**, which is DummyJSON's test user.
3. Keep the phone in portrait, at the normal font size. Hide personal notifications.
4. Take the screenshot with **Power + Volume down**.
5. Copy it to `docs/screenshots/` with **the same filename** (`.jpg`). Don't crop, resize or convert it.
6. The README already references these filenames, so a replaced file shows up without any README change. If the new capture shows a different state, update the captions in the main README and the table above.
