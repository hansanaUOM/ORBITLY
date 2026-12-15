# Screenshot capture guide

This folder holds the README's screenshots. **Every screenshot must be a genuine capture of Orbitly running on a physical phone in Expo Go.** Mock-ups, edited images and emulator captures are not allowed.

**Status: no screenshots have been captured yet.** The main README lists each one as pending and links to no image files until they exist.

## Before you start

1. On the computer, run `npm start`, with the phone on the same Wi-Fi network.
2. Open the project in **Expo Go**: scan the QR code with Expo Go on Android, or with the Camera app on iOS.
3. Use the public demo account **`emilys` / `emilyspass`**. It is DummyJSON's test user, so no personal data appears.
4. For clean images:
   - clear or hide personal notifications in the status bar;
   - keep the phone in portrait;
   - use the normal font size.
5. Take each screenshot with the phone's own shortcut:
   - most Android phones: **Power + Volume down**;
   - iPhone: **Side button + Volume up**.
6. Copy the images to the computer (USB cable, Google Drive, or email to yourself). Save them here as **PNG** with exactly the filenames below. Don't crop out the status bar or stretch the images.

## Screenshots to capture

| # | Screen | Filename | Required state | How to get there |
|---|---|---|---|---|
| 1 | Login | `login.png` | Signed out. Empty fields. The Orbitly emblem, the tagline and the demo-account hint visible. | If signed in: **Profile** tab → **Log out**. The Login screen appears. Capture it before typing anything. |
| 2 | Home | `home.png` | Signed in and **online**. The "Hello, Emily" greeting, the **Astronomy Picture of the Day** card with its image, and the start of **Space news** with at least one card image. No offline banner. | Sign in with the demo account. Wait until the pictures have loaded, then capture with the list scrolled to the top. |
| 3 | Details | `details.png` | Online. A news article's Details screen with its image, title, source, date and summary, and the **filled** heart (saved). | On Home, tap a news card that has a picture. On Details, tap the heart once so it fills. Capture at the top of the screen. |
| 4 | Favourites | `favourites.png` | At least **two** saved items, ideally one news article and the Astronomy Picture of the Day, under "N saved items · newest first". | Save a second item: open the picture of the day on Home and tap its heart. Then open the **Favourites** tab. |
| 5 | Offline Home | `offline-home.png` | **Airplane mode on.** The offline banner "You're offline — showing saved content" at the top, and the saved lists with their "Saved … · Last updated …" labels. | First load Home online (screenshot 2 does this). Then turn on airplane mode, close Orbitly completely (swipe it away from recent apps), and reopen it from Expo Go. Wait for the saved lists, then capture. Turn airplane mode off afterwards. |
| 6 | Profile | `profile.png` | Signed in. The avatar (or user icon), "Emily Johnson", @emilys, the email and the **Log out** button. | Open the **Profile** tab. |

Optional extras, only if they are useful:

| Screen | Filename | Required state | How to get there |
|---|---|---|---|
| Register | `register.png` | The Create account form showing inline validation errors | Login → **Create an account** → tap the submit button with the fields empty. |
| Not available offline | `offline-not-available.png` | Details in airplane mode for an item that was never saved | Hard to reach on purpose: items on Home are always saved. Skip it unless such an item is at hand. |

**Notes for screenshot 5:**
- Expo Go loads the app's JavaScript from the computer. If Orbitly can't start in airplane mode, use another route to the same offline state: keep Wi-Fi on but unplug the router's internet connection. The phone then reports no internet, and Orbitly shows the same offline screen.
- Images appear offline only if the phone's image cache still has them. Otherwise a placeholder is shown, which is the real offline behaviour and fine to capture.

## After capturing

Tell Claude which files are in this folder. The main README's Screenshots section will then show exactly those files. Until then it shows no image links, so nothing is broken.

For reference, this is the layout the README will use, with only the files that actually exist:

```markdown
| Login | Home | Details |
|---|---|---|
| <img src="docs/screenshots/login.png" alt="Orbitly login screen" width="240"> | <img src="docs/screenshots/home.png" alt="Orbitly Home with the picture of the day and space news" width="240"> | <img src="docs/screenshots/details.png" alt="Details of a news article" width="240"> |
```
