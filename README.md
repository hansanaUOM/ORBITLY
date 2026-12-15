# 🪐 Orbitly – Space & Science Explorer

> **Explore Beyond the Ordinary.**

Orbitly is a cross-platform mobile app for Android and iOS, built with **Expo**, **React Native** and **TypeScript**. It brings spaceflight news and NASA's Astronomy Picture of the Day into one place. You can save the discoveries you care about and keep reading them **without a connection**.

Space news and astronomy imagery are spread across many websites, and reading them usually needs a steady connection. That isn't available in flight, on poor mobile data or in remote areas. Orbitly is built **offline-first**, the mandatory twist of this assignment:
- every successful load is kept on the device;
- saved content stays readable offline;
- the app refreshes by itself when the connection returns;
- a failed refresh never destroys what you already have.

**Highlights**

- Sign in with the DummyJSON demo account (registration is simulated by DummyJSON, see [Authentication](#authentication)). The session is stored in the device Keychain/Keystore.
- **Home:** the latest spaceflight news plus a featured NASA Astronomy Picture of the Day. Each section has its own loading, error and empty state.
- **Details** by ID; full content, in-app browser for the original article.
- **Favourites:** saved per user, kept after restarts and logout, and readable offline.
- **Offline-first:** saved lists with a "Last updated" time, an offline banner, offline Details, automatic refresh on reconnection, and a non-blocking notice when a refresh fails.
- An accessible, dark, space-themed design system with Feather icons and 48 dp touch targets.
- **Bonus:** subtle Reanimated feedback on the favourite heart and on card presses, which respects the phone's reduce-motion setting.

> **Project status:** every mandatory feature and the bonus are implemented and covered by automated tests (see [Testing and quality](#testing-and-quality)). An installable Android APK was built with EAS and passed a full smoke test on a physical phone (see [Android APK](#android-apk-eas-preview-build)). What remains:
> - the demo video (T46).
>
> Orbitly has **no custom backend**: it calls three public APIs directly and keeps its data on the device.

---

## Contents
1. [Screenshots](#screenshots)
2. [Features](#features)
3. [Tech stack](#tech-stack)
4. [External APIs](#external-apis)
5. [Architecture](#architecture)
6. [State management](#state-management)
7. [Offline-first design](#offline-first-design)
8. [Design system, accessibility and motion](#design-system-accessibility-and-motion)
9. [Getting started](#getting-started)
10. [Testing and quality](#testing-and-quality)
11. [Manual QA checklist](#manual-qa-checklist-physical-phone)
12. [Key decisions](#key-decisions)
13. [Future backend](#future-nodejs-backend)
14. [Academic information](#academic-information)

---

## Screenshots

Genuine captures from a physical Android phone running Orbitly in Expo Go (1080 × 2400). The capture guide is in [`docs/screenshots/README.md`](docs/screenshots/README.md).

| Login | Home | Details |
|---|---|---|
| <img src="docs/screenshots/login.jpg" alt="Orbitly login screen with the planet emblem, tagline, demo-account hint and sign-in form" width="240"> | <img src="docs/screenshots/home.jpg" alt="Home screen greeting Emily, with the Astronomy Picture of the Day card and the Space news heading" width="240"> | <img src="docs/screenshots/details.jpg" alt="Details screen of a NASA news article with its image, source, date, author, summary and favourite heart" width="240"> |
| Signed out: emblem, tagline, demo-account hint, sign-in form | Greeting and the Astronomy Picture of the Day; the Space news list starts below | A news article: image, source, date, author, summary and the favourite heart |

| Favourites | Offline | Profile |
|---|---|---|
| <img src="docs/screenshots/favourites.jpg" alt="Favourites tab listing two saved items, newest first: a news article and the picture of the day" width="240"> | <img src="docs/screenshots/offline-home.jpg" alt="Home in airplane mode with the yellow banner: You are offline, showing saved content" width="240"> | <img src="docs/screenshots/profile.jpg" alt="Profile tab with avatar, Emily Johnson, username, email and the Log out button" width="240"> |
| Two saved items (news + picture of the day), newest first | Airplane mode: the offline banner above Home; already-loaded content stays visible | Avatar, name, username, email and Log out |

> The offline screenshot was taken by turning on airplane mode with the app open. Content already loaded stays visible, so the "Saved … · Last updated …" label isn't shown. That label appears when the app is started offline and shows its saved lists (see [Offline-first design](#offline-first-design)).

## Features

Every feature below is implemented and covered by automated tests. On-device checks are in the [Manual QA checklist](#manual-qa-checklist-physical-phone).

**Accounts and session**
- **Login** with inline validation and DummyJSON sign-in.
  - The session (tokens and a minimal profile) is saved to SecureStore *before* the app opens.
  - Errors are friendly, and the demo account is shown on the Login screen.
- **Registration**, simulated by DummyJSON.
  - The form validates all six fields and sends `POST /users/add`.
  - DummyJSON returns a user but **doesn't save it**, so Orbitly returns to Login with the username filled in and an honest notice. It never pretends the account exists.
- **Session restore** at launch. It works offline, and the splash stays up until it's done. A storage error shows a "Try again" screen instead of signing the user out.
- **Background session check:** an expired access token is renewed silently. Being offline never signs you out.
- **Logout** deletes the saved session first, then signs out and clears the API cache. If deletion fails, the user stays signed in and can try again.
- **Profile tab:** avatar (with a fallback icon), name, username and email. Home greets the user by first name ("Hello, Emily").

**Discovery**
- **Home**, in two independent sections:
  - a featured **NASA Astronomy Picture of the Day** (the newest of the last 3 days);
  - the latest **Space news** (20 articles from the Spaceflight News API).
  - Each section has its own loading, error-with-Retry and empty state. Pull-to-refresh is available, and an APOD outage never breaks the news, or vice versa.
- **Discovery cards:** image or placeholder, News/APOD badge, title, publisher, date, summary and a favourite heart. Each card is one accessible button.
- **Details** receives only an item ID (`/discovery/news-41418`, `/discovery/apod-2026-12-13`).
  - It shows the full content: picture or video still frame, title, source, date, author or credit, and summary.
  - **Read full article** / **Open on NASA** open in an in-app browser (HTTPS links only).
  - It has loading, retryable error, not-found and invalid-link states.

**Favourites**
- A heart on every card and on Details. It updates everywhere at once and is disabled until the user's favourites have loaded.
- The **Favourites tab** lists every saved news article and picture, newest first.
  - It reads only from the device (no network), so it works offline.
  - It has empty ("No favourites yet" with **Explore**), loading and read-error states.
- Saved per user as complete item snapshots in AsyncStorage. They survive restarts and are kept after logout.

**Offline-first** (details in [Offline-first design](#offline-first-design))
- The last successful news list and picture list are saved on the device, **only after a successful, valid response**.
- On launch, the saved lists are loaded and shown with "Saved news · Last updated …", even on an offline cold start.
- An **offline banner** ("You're offline — showing saved content") appears above every signed-in screen.
- **Details offline:** anything on Home, in the saved lists or in favourites opens without a request. Anything else says "Not available offline" at once, without waiting for a timeout.
- **Automatic refresh** of both sections when the connection returns.
- **Refresh failure:** a small "Couldn't update …" notice with Retry. The saved lists and favourites are never touched.

**Interface**
- A space-themed design system (colour, spacing, radius, typography and motion tokens) with Feather icons.
- Accessible controls: roles, labels and states, 48 dp touch targets, WCAG AA text contrast, and text that grows with the system font size.
- Responsive layout: content is limited to 800 dp on wide screens.
- **Bonus (Reanimated):**
  - the favourite heart pops when an item is added and dips when it is removed;
  - cards shrink slightly while pressed;
  - both are skipped when the phone's reduce-motion setting is on.
- An Orbitly app icon, Android adaptive and themed icons, a branded splash screen, and the emblem on Login.

## Tech stack

Only packages that the app actually uses are listed. A few template dependencies are installed but unused (see `CLAUDE.md` §3.12).

| Area | Technology | Used for |
|---|---|---|
| Framework | Expo SDK 58, React Native 0.88, React 19, TypeScript 6 (`strict`) | The app itself; runs in Expo Go |
| Navigation | Expo Router 58 (built on React Navigation) | File-based routes, `Stack.Protected` auth guard, bottom tabs, typed routes |
| State | Redux Toolkit 2 + React Redux 9 | Slices (auth, favourites, connectivity, feed cache) and listener middleware |
| Data fetching | RTK Query (part of Redux Toolkit) | All API requests: caching, loading/error state, request de-duplication |
| Secure storage | `expo-secure-store` | The session (tokens + minimal profile) in the iOS Keychain / Android Keystore |
| Local storage | `@react-native-async-storage/async-storage` 2.2 | Favourites (per user) and the offline feed cache |
| Connectivity | `@react-native-community/netinfo` 12 | Online / offline / unknown state, offline banner, refresh on reconnect |
| Images | `expo-image` | Card, APOD, Details and avatar images with a memory and disk cache |
| Links | `expo-web-browser` | Opening the original article / NASA page in an in-app browser |
| Animation | `react-native-reanimated` 4.7 | Favourite-heart and card-press feedback (bonus) |
| Icons | Feather via `@react-native-vector-icons/feather` 14 | All icons, through one shared `Icon` component (works in Expo Go) |
| Launch | `expo-splash-screen` | Splash kept up until the saved session has been checked |
| Layout | `react-native-safe-area-context` | Safe areas on every screen and under the offline banner |
| Quality | ESLint 9 (`eslint-config-expo`), `tsc --noEmit` | Linting and type checks |
| Testing | Jest 30 (`jest-expo`), React Native Testing Library 14, `expo-router/testing-library` | Unit, component and full-route integration tests |
| E2E (optional) | Maestro | One flow, written but **not yet run** (see [Maestro](#end-to-end-flow-maestro-optional-not-yet-run)) |

## External APIs

| API | Used for | Auth / key |
|---|---|---|
| [DummyJSON](https://dummyjson.com/docs/auth) | Login (`/auth/login`), current user (`/auth/me`), token refresh (`/auth/refresh`), simulated registration (`/users/add`) | None |
| [Spaceflight News API v4](https://api.spaceflightnewsapi.net/v4/docs/) | Space news articles (`/v4/articles/`, `/v4/articles/{id}/`) | None |
| [NASA APOD Basic API](https://api.nasa.gov/assets/files/apod/APOD-APIs-and-RSS-info.pdf) | Astronomy Picture of the Day (`science.nasa.gov/wp-json/wp/v2/apod-basic`: recent entries by date range, one entry by date) | None |

All three are public, so **no API keys or environment variables are needed**. Every base URL lives in one module, `src/services/config.ts`.

> ⚠️ NASA retired the original APOD API (`api.nasa.gov/planetary/apod`) on 1 December 2026; it returned HTTP 503 during development checks. Orbitly uses NASA's replacement **APOD Basic** JSON API, which needs no API key. The picture is still a separate section with its own error and cache handling, so the news keeps working if NASA is unavailable.

## Architecture

### Layers

```
Routes (src/app, Expo Router)        thin screens: read hooks, pass navigation callbacks
   │
Feature modules (src/features/*)     components, hooks, slices, RTK Query endpoints, normalisers
   │
Store (src/store)                    Redux store: slices + RTK Query + listener middleware
   │
Services (src/services)              base URLs, shared base query and error mapping,
   │                                 SecureStore and AsyncStorage wrappers, in-app browser
   │
Public APIs + device storage         DummyJSON, Spaceflight News, NASA APOD · Keychain/Keystore · AsyncStorage
```

Rules that keep it maintainable:
- Screens never call `fetch` or storage directly.
- Only the services touch native storage.
- Side effects (saving favourites, writing the feed cache, refreshing on reconnect) run in store listeners, not in components.

### Folder structure

The code is organised by **feature**. Tests live next to the code in `__tests__/` folders.

```
src/
  app/                       Expo Router routes only
    _layout.tsx              Redux Provider, theme, splash, session restore, auth guard (Stack.Protected)
    (auth)/                  login.tsx, register.tsx            (signed out only)
    (app)/                   offline banner above a Stack       (signed in only)
      (tabs)/                index.tsx (Home), favourites.tsx, profile.tsx
      discovery/[id].tsx     Details
  features/
    auth/                    validation, DummyJSON endpoints (api/), auth slice, session storage,
                             launch restore, background session check, logout, Login/Register forms
    discovery/               DTO types + DiscoveryItem model, IDs, normalisers, news + APOD endpoints (api/),
                             useDiscoveryFeed / useDiscoveryItem hooks, cards, news feed, APOD highlight, Details
    favourites/              slice + selectors, per-user persistence listener, stored-data validation,
                             FavouriteButton, FavouritesList
    offline/                 connectivity slice + NetInfo listener, feed cache (storage, slice, write-on-success,
                             launch hydration), reconnect refresh, offline banner, "Last updated", refresh notice
    profile/                 greeting, avatar, profile details
  components/                ThemedText, ThemedView
    ui/                      Icon, Button, IconButton, TextField, Screen, Card, Loading/Error/Empty states
  constants/theme.ts         design tokens (colours, spacing, radius, typography, motion, touch target)
  hooks/                     useTheme, useHideSplashScreen (+ unused useColorScheme, kept from the template)
  services/
    config.ts                API base URLs
    api/                     base-api.ts (single RTK Query API, 15 s timeout), app-error.ts, query-errors.ts
    storage/                 secure-storage.ts (SecureStore), local-storage.ts (validated JSON in AsyncStorage)
    browser.ts               in-app browser, HTTPS-only
  store/                     setupStore, typed hooks, DevTools redaction, store actions
  test-utils/                shared test helpers (SecureStore mock, fetch stubs, storage and animation helpers)
  utils/                     date formatting
test/                        Jest setup (native mocks, Reanimated setup and resolver, CSS stub)
assets/images/               app icon, adaptive-icon layers, splash, favicon, Login brand mark
scripts/                     generate-brand-assets.js (regenerates every image in assets/images/)
docs/screenshots/            README screenshots and the capture guide
.maestro/                    optional Maestro E2E flow
```

### Navigation

```
src/app/_layout.tsx            Redux Provider + theme + auth guard (Stack.Protected)
├── (auth)/                    shown only when signed out
│   ├── login.tsx              /login
│   └── register.tsx           /register
└── (app)/                     shown only when signed in (offline banner + Stack)
    ├── (tabs)/                bottom tabs with Feather icons
    │   ├── index.tsx          /            Home
    │   ├── favourites.tsx     /favourites
    │   └── profile.tsx        /profile
    └── discovery/[id].tsx     /discovery/news-41418   Details, pushed above the tabs
```

- **Auth flow:** the guards read `auth.status` from Redux. Signing in or out switches flows automatically; no screen navigates by itself. Deep links into the app go to Login when signed out.
- **App flow:** bottom tabs **Home · Favourites · Profile**. Details sits on top of the tabs, so it can be opened from Home and from Favourites.
- **Details receives only an `id`** (`news-41418`, `apod-2026-12-13`), never the item object. The route and its parameter are type-checked with Expo Router's typed routes, and the ID is validated (`parseDiscoveryId`) before use.

### API communication and data normalisation

- **One RTK Query API** (`src/services/api/base-api.ts`). Each feature injects its endpoints, with full URLs from `src/services/config.ts`.
  - Every request has a **15-second timeout**.
  - Errors are converted to a fixed set of user-facing messages (`toAppError`). Response bodies and stack traces are never shown.
- **One app model.** Spaceflight News articles and NASA APOD entries are validated and converted into the same `DiscoveryItem`: `id`, `source`, `title`, `summary`, `imageUrl`, `mediaType`, `publishedAt`, `sourceName`, `externalUrl`, `credit`. Screens, favourites and the offline cache only ever see this model.
- **Defensive normalisers** (`features/discovery/normalizers.ts`):
  - they never throw;
  - they drop items without a valid ID or title, and remove duplicates;
  - they turn HTML into plain text;
  - they accept only HTTPS images, and never use a video page as a picture.
  - A response in which nothing is valid is reported as an "unexpected response" error, not as an empty list.

### Authentication

**Sign-in**
1. The Login form validates the fields and shows errors inline.
2. It calls DummyJSON `POST /auth/login`, sending the password exactly as typed.
3. Inside the request handler, the session (tokens plus profile) is saved to SecureStore. Only after that succeeds is the profile returned, and `signedIn(user)` switches to the Home tabs.
4. If the session can't be saved, sign-in fails with a friendly message. The app never enters the signed-in area without a stored session.
5. Tokens never reach Redux. The password is cleared from the form after every attempt. Redux DevTools redacts the arguments of the login, registration, current-user and refresh requests.

Demo account: `emilys` / `emilyspass`.

**Staying signed in**
1. On launch the splash screen stays up while Orbitly reads the saved session from SecureStore. This works offline and makes no network request.
2. With a session the app opens on Home; without one, on Login. Neither flashes first.
3. If secure storage can't be read, Orbitly does **not** treat that as "signed out". It shows a "Try again" screen and keeps the session. A 10-second safety timeout means the splash can't hang.

**Checking the session online**
1. After a restore, Orbitly checks the session with `GET /auth/me` in the background. The app is already open.
2. On HTTP 401 (expired access token), it renews the tokens with `POST /auth/refresh` and saves them, with nothing visible on screen.
3. If the refresh token itself is rejected (401/403), Orbitly logs out the normal way.
4. **Being offline never signs you out:** network errors, timeouts and server errors keep the session for the next launch.
5. A late answer can't undo a logout or overwrite a newer sign-in.

**Registration (simulated by DummyJSON)**
1. The Register form validates all six fields, then calls `POST /users/add`.
2. DummyJSON returns a new user but **does not save it**: we checked, and a newly added user can't log in.
3. Orbitly returns to Login with the username filled in and a notice that the account wasn't saved, pointing to the demo account.
4. Registration never signs in, never creates a session, and never puts passwords in navigation parameters or app state.

**Profile and logout**
1. The Profile tab shows the avatar, full name, username and email from app state. A missing or broken picture falls back to a user icon.
2. **Log out** deletes the saved session first. Only after that succeeds is the user signed out and the API cache cleared, and the app returns to Login by itself.
3. If deletion fails, the user stays signed in (the session still exists) and sees a friendly error with Try again. Favourites and the saved feed stay on the device.

## State management

Orbitly uses **Redux Toolkit**, with **RTK Query** for server data. Not everything lives in one place: each kind of data has one owner, and only the right data is persisted, in the right storage.

| Data | Owner in the app | Persisted in | Why there |
|---|---|---|---|
| API data: news list and articles, APOD list and entries | RTK Query cache (`state.api`) | Memory only | Caching, loading/error state, de-duplication and refetching come for free |
| Auth requests (login, register, current user, refresh) | RTK Query **mutations** | — (results hold the profile only) | Their arguments contain passwords or tokens. RTK Query stores the arguments of *queries* in state, but not of mutations, and the background session check isn't tracked in state at all |
| Auth status + user profile | `auth` slice | SecureStore (with the tokens, as one session) | Needed by the route guard, Home and Profile; restored offline at launch |
| Access and refresh tokens | **Never in Redux** | SecureStore only | Keychain/Keystore encryption, as the assignment requires |
| Favourites (signed-in user) | `favourites` slice | AsyncStorage, one key per user | Saved by a listener; full snapshots so they open offline |
| Saved news and APOD lists | `feedCache` slice | AsyncStorage, one key per source | Written only after a valid success; read at launch |
| Connectivity | `connectivity` slice | Not persisted | Online / offline / unknown from NetInfo |

**How the parts work together**
- **Screens use hooks only.** For example, Home's sections call `useDiscoveryFeed(source)`. It combines the live RTK Query result with the saved list from the `feedCache` slice and returns what to show (live, saved, loading, error or empty).
- **Listeners** on the store's listener middleware do the side effects:
  - persist favourites;
  - write the feed cache when a list request fulfils with valid data;
  - load the saved lists at launch;
  - refresh both lists when the device reconnects.
  - Because they react to actions, the rules (such as "never overwrite the cache on failure") are explicit and tested in one place.
- **Services** wrap native storage. Components never touch SecureStore or AsyncStorage.

**Why this approach**
- **RTK Query** handles requests, caching, loading and error state and de-duplication with little code. Hand-written thunks would repeat all of that for every endpoint.
- **Slices** hold client state that isn't server data. Each is small, typed and unit-tested.
- **No `redux-persist`.** It would save the whole state automatically. That makes it hard to guarantee that tokens never reach AsyncStorage, and that a failed refresh never replaces good saved data. Orbitly's own listeners persist exactly the two things that need it, and only after a successful, validated result.
- **Refresh on reconnection** uses Orbitly's own listener, not RTK Query's `refetchOnReconnect` (see [Key decision 10](#key-decisions)).

## Offline-first design

**Guarantee:** the app shows the newest content it has *successfully* loaded, and nothing that fails can take that content away. It can't fetch new information without a connection, and it can only show content that was loaded at least once.

### Data flow

```mermaid
flowchart TD
  APIs["Spaceflight News / NASA APOD"] --> RTKQ["RTK Query list requests"]
  RTKQ -->|"valid, non-empty success only"| Persist["feed-cache persistence listener"]
  Persist -->|"1. write"| Storage[("AsyncStorage<br/>orbitly.feedCache.v1.news / .apod")]
  Persist -->|"2. only after the write succeeds"| Slice["feedCache slice"]
  Storage -->|"read at launch (hydration)"| Slice
  RTKQ --> Hook["useDiscoveryFeed(source)"]
  Slice --> Hook
  Hook --> Home["Home section: live list,<br/>or saved list + Last updated"]
  NetInfo["NetInfo (one subscription)"] --> Conn["connectivity slice<br/>online / offline / unknown"]
  Conn --> Banner["Offline banner"]
  Conn -->|"offline → online"| Reconnect["reconnect-refresh listener"]
  Reconnect -->|"refetch news + APOD once"| RTKQ
```

### How it behaves

1. **Caching on success only.**
   - When the news list or the picture list loads, a listener checks that it is valid and non-empty, then saves it as `{ version, source, savedAt, items }`.
   - News and APOD are saved separately.
   - A failed request, an empty list or a list with any invalid item **never writes or clears anything**. A slow, older request that finishes late is ignored.
   - The in-memory copy is updated only after the device write succeeds.
2. **Launch hydration.**
   - Both saved lists are read in the background at launch. Nothing waits for them: the splash, session restore and navigation carry on.
   - A saved record is used only if every field and item validates.
3. **What a Home section shows:**

   | Live request | Saved list | Section shows |
   |---|---|---|
   | Returned items | any | Live items |
   | Loading, failed, or returned an empty list | Present | Saved items + "Saved news · Last updated 13 Dec 2026, 09:15" |
   | Failed / empty | None | The error (Retry) / empty state |
   | Any | Still being read | Loading, never an early error |

4. **Offline.** Connectivity comes from one NetInfo subscription.
   - If either "connected" or "internet reachable" is false, the app is offline. Until NetInfo reports, the state is unknown, and the banner isn't shown.
   - The banner appears above every signed-in screen (Home, Favourites, Profile, Details), never on Login.
5. **Details offline.** Details looks on the device first, in this order:
   1. lists already loaded in this session;
   2. the item's own cached request;
   3. the saved lists;
   4. the signed-in user's favourites.
   - Only if none has it does Details make a request.
   - While offline it makes no request at all. It shows "Not available offline" straight away (after waiting for the saved lists or favourites to load), and loads the item by itself once the connection is back.
6. **Favourites offline.** The Favourites tab never uses the network. Favourites are complete snapshots, so each one opens in Details offline and survives restarts.
7. **Reconnection.** On a real offline → online change, and only while signed in, a listener refreshes the news and the picture **once each**.
   - The first online report at launch doesn't count, nor does online → unknown → online. A flapping connection doesn't duplicate requests: a refresh already running is joined, not repeated.
   - The cards stay on screen while the refresh runs.
8. **Refresh failure.** If a section is showing cards, its latest request failed and the device is known to be online, a notice appears above that section only: "Couldn't update the news" / "…the picture of the day", with "You're still viewing saved content." and **Retry**.
   - It never shows technical details.
   - It isn't shown offline (the banner explains that), while a refresh is running, or after a valid empty response.
   - When a section has nothing to show at all, the full error state with Retry appears instead.

### Images offline

Discovery images use `expo-image` with `cachePolicy="memory-disk"`, so a picture that was **displayed** while online can usually be shown offline later. This is a cache, not a download:
- pictures never displayed online aren't available;
- the system may evict cached files.

Either way, a themed placeholder is shown instead. Orbitly doesn't promise that every image is available offline.

> **Two different caches on Android.** React Native's HTTP client keeps its own short-lived HTTP cache. Spaceflight News responses may be reused for up to 10 minutes and APOD for 1 minute, so a request made "offline" can briefly succeed from it. Such a section looks live and has no "Last updated" label. Only Orbitly's own saved lists show that label.

### Storage overview

| Data | Storage | Key |
|---|---|---|
| Session: access/refresh tokens + minimal profile | `expo-secure-store` (Keychain / Keystore) | `orbitly.session` |
| Favourites | AsyncStorage | `orbitly.favourites.v1.<userId>` |
| Saved lists | AsyncStorage | `orbitly.feedCache.v1.news`, `orbitly.feedCache.v1.apod` |
| Images | `expo-image` memory and disk cache | managed by `expo-image` |

- **Favourites persistence:**
  - favourites load automatically after sign-in or a restored session, and stay on the device after logout;
  - saved data is validated on load, and corrupt entries are ignored;
  - if storage can't be read, favourites still work for that session but aren't written, so an intact saved list is never overwritten;
  - writes for one user are applied in order.
- **Session storage:**
  - the session is one validated entry, and corrupt data is deleted;
  - a storage failure is reported as an error rather than as "signed out";
  - the `expo-secure-store` config plugin in `app.json` excludes it from Android Auto Backup, because restored entries couldn't be decrypted.

### Offline verification checklist

A manual check on a real device (Expo Go is fine). Sign in first with the demo account.

**A. Offline cold start**
1. Open Orbitly while online.
2. Wait for the news, the Astronomy Picture of the Day and their images to load.
3. Close the app completely (swipe it away from recent apps).
4. Turn on airplane mode.
5. Reopen Orbitly.
6. Expected:
   - the offline banner "You're offline — showing saved content" is visible;
   - the saved news and picture appear, each with "Saved … · Last updated …";
   - there is no error screen and no "Couldn't update" notice.

   Images appear only if the device still has them in its image cache; otherwise a placeholder is shown. In Expo Go, the app bundle itself must also be available offline (see the note below).

**B. Offline Details and Favourites** (still in airplane mode)
1. Tap a saved news card. Its Details screen opens with title, summary and source.
2. Go back and tap the saved picture of the day. Its Details screen opens.
3. Open the Favourites tab. Every favourite is listed.
4. Tap a favourite that is not in the saved news or picture lists (for example, one saved days ago). Its Details screen opens from the saved snapshot.
5. Expected: no loading spinner that waits for a timeout, and no error screens. An item that was never saved shows "Not available offline".

**C. Reconnection**
1. Go back to Home, still offline.
2. Turn off airplane mode and wait for Wi-Fi or mobile data (usually 5–15 seconds).
3. Expected:
   - the offline banner disappears;
   - the news and the picture refresh by themselves, with no pull-down needed;
   - the cards stay visible while the refresh runs;
   - the "Last updated" labels disappear once the live lists arrive.

   Within about 10 minutes of the last load, Android's own HTTP cache may return the same articles. That is still a successful refresh.

**D. Failed refresh**

Airplane mode alone **cannot** produce this notice: the app knows it is offline, shows the banner instead, and the notice is deliberately hidden. The phone needs to be online while one API fails.
- **On a device:** use a network where you can block a single host while the rest of the internet works, such as a router's site or domain blocking, or a Pi-hole or AdGuard DNS filter.
  1. Block `api.spaceflightnewsapi.net` (news) or `science.nasa.gov` (APOD).
  2. Wait until the last successful load is older than Android's HTTP cache lifetime (10 minutes for news, 1 minute for APOD). Until then, the request may be answered from that cache and succeed.
  3. Pull down on Home, or reconnect after airplane mode so the automatic refresh runs.
  4. Expected:
     - a "Couldn't update the news" (or "…the picture of the day") notice appears above that section only;
     - the cards stay;
     - the other section is unaffected;
     - Favourites are unchanged.
  5. Unblock the host and tap **Retry** on the notice, or pull down. The notice disappears and fresh content appears.
  - DNS caching can delay both the block and the unblock by a few minutes.
- **Without network control:** the same scenarios are covered automatically by `npx jest src/__tests__/offline-refresh-failure-flow-test.tsx`. That suite uses the real store, listeners and storage, with the API answering 503, invalid data, empty lists or network errors per source.

**E. Restart and persistence**
1. Close Orbitly completely and reopen it, online or offline.
2. Expected:
   - the saved news, picture and favourites are still there;
   - favourites keep their order;
   - the app is fully usable (tabs, Details, hearts).

> **Expo Go note:** Expo Go loads the app's JavaScript from the Metro dev server on your computer. A cold start in airplane mode works only if Expo Go has kept the bundle. If it can't load, keep Wi-Fi on and unplug the router's internet connection instead: the phone then reports no internet, and the app behaves as offline.

## Design system, accessibility and motion

### Design system

All styling comes from `src/constants/theme.ts`. Components use tokens, never raw colours or sizes.

- **Colours:** a dark deep-space palette is the default and the only active theme:
  - background `#0B0D17`, nebula-violet primary `#8C7CFF`, cyan accent `#3DD6F5`;
  - a matching light palette has the same semantic keys (`background`, `surface`, `text`, `primary`, `warning`, …).
- **Tokens:**
  - `Spacing`, `Radius` and `Typography` (`display`, `title`, `heading`, `body`, `caption`, `label`), using system fonts;
  - `Opacity`, `BorderWidth` and `Motion`;
  - `TouchTarget = 48` and `MaxContentWidth = 800`.
- **Shared components:**
  - `ThemedText` and `ThemedView`;
  - `Button` (primary, secondary, ghost; loading and disabled), `IconButton` and `TextField` (label, error, password toggle);
  - `Screen` (safe areas, max width, optional scrolling and keyboard avoidance) and `Card`;
  - `LoadingState`, `ErrorState` (with Retry) and `EmptyState`, for consistent states on every screen.
- **Icons:** all icons go through one component, `src/components/ui/icon.tsx`. The Feather glyph names are type-checked. `@react-native-vector-icons/feather` is Expo's recommended replacement for the deprecated `@expo/vector-icons`.
- **Branding:** the Orbitly emblem is a violet planet in a tilted cyan orbit, with a small moon, on the deep-space background.
  - It is used for the app icon (including Android adaptive and themed icons), on the splash screen above an "Orbitly" wordmark, and on Login.
  - The images are generated by `node scripts/generate-brand-assets.js`, which needs no extra packages.
  - Expo Go shows its own icon and not the configured splash. Both were confirmed on the installed APK (T45).

### Accessibility and responsiveness

Audited in T39 by reading the source and with automated tests.

- **Touch targets:** every control is at least 48 × 48 dp, including the favourite heart, the password toggle and tab items. The heart on a card is a separate control next to the card's button, never nested inside it.
- **Screen readers:**
  - every control has a role and a name;
  - a card is one button whose label includes the source, title, publisher, date and favourite state;
  - toggles report `selected`, and disabled or busy controls report their state;
  - decorative icons and pictures are hidden, and section titles are headers.
  - Errors, the offline banner and refresh failures are polite alerts. On iOS, which has no live regions, the banner and form field errors are announced once each.
- **Contrast:** every text colour is at least 4.5:1 on every surface in both palettes, guarded by `theme-contrast-test.ts`. Input outlines are at least 3:1.
- **Text size and narrow screens:**
  - text follows the system font size;
  - button labels wrap instead of being cut off;
  - rows let text shrink and wrap;
  - card titles and summaries are limited to 3 lines, and Details shows everything.
- **Wide screens:** content is centred at no more than 800 dp. The app is portrait-only.

**Not yet checked on a device:**
- the smallest phone widths and tablets;
- TalkBack and VoiceOver reading order and speech, including the platform-provided tab bar and back button;
- the tab bar at very large font sizes.

### Motion (bonus)

Two short feedback animations use Reanimated 4 shared values on the UI thread. There are no per-frame React re-renders and no new packages.

- **Favourite heart:** pressing it pops the heart to 1.25× and back when adding, or dips it to 0.85× and back when removing (about 0.3 s).
  - The favourite is saved **first**. The filled circle, label and selected state come from Redux, so they are correct immediately.
  - Each tap replaces the running animation and every animation ends at normal size, so fast taps can't leave it stuck.
  - It animates only on the user's press, not when favourites load after sign-in.
- **Cards:** shrink to 0.97× while pressed and ease back on release, using the card button's own press-in and press-out.
  - Press-out also fires for a cancelled press (for example when scrolling), so a card never stays shrunk.
  - The heart remains a separate button.
- **Reduced motion:** with the phone's "Reduce motion" (iOS) or "Remove animations" (Android) setting on, neither animation runs. The heart's filled circle and the card's dimming on press still show what happened. Reanimated reads the setting when the app starts, so a change takes effect after restarting Orbitly.

## Getting started

### Prerequisites

- **Node.js** LTS. The project was developed with Node 22.19.0 and npm 10.9.3; `package.json` doesn't pin an engine.
- A phone with **Expo Go** (recommended). An Android emulator or iOS simulator also works but isn't needed.
- Internet access for the first load: the three public APIs need no accounts or keys.

### Install

```bash
git clone https://github.com/hansanaUOM/ORBITLY.git
cd ORBITLY
npm install
```

**No environment variables or API keys are needed.** All base URLs are in `src/services/config.ts`.
- Earlier versions read an optional NASA key from `EXPO_PUBLIC_NASA_API_KEY`. It was removed in T22, together with `.env.example`, because the APOD Basic API needs no key. An old `.env.local` can be deleted.
- If a variable is ever added, remember that Expo inlines `EXPO_PUBLIC_*` values into the app bundle. They are **not secret**.

### Run

```bash
npm start          # expo start: dev server; scan the QR code with Expo Go (phone on the same Wi-Fi)
npm run android    # expo start --android
npm run ios        # expo start --ios (needs macOS for the simulator)
npm run web        # expo start --web (web is not a target platform)
```

Then sign in with the DummyJSON demo account **`emilys` / `emilyspass`**. It is also shown on the Login screen.

### Android APK (EAS preview build)

A standalone APK runs without Expo Go or the dev server.
- **Configuration:** `eas.json` has one `preview` profile (internal distribution, APK). `app.json` holds the Android package `com.hansanauom.orbitly` and the EAS project ID.
- **Build:** you need an Expo account with access to the project:

  ```bash
  npx eas-cli@28.4.0 login                                       # interactive, once
  npx eas-cli@28.4.0 build --platform android --profile preview  # builds in the cloud; signing key managed by EAS
  ```

- **Install:**
  1. When the build has finished, open its page on expo.dev and download the `.apk`.
  2. If installing straight from the phone's browser fails with "package appears to be invalid", download the APK on a computer instead, copy it to the phone (USB or cloud drive), and open it there. That worked for the T45 build.
  3. Android asks once to allow installs from that app (browser or file manager).
- **Verified (T45):** build `f3470e5a-fa81-4122-9e30-73b69f9665ae` (version 1.0.0, versionCode 1) was installed on a physical Android phone. The smoke test passed in full: standalone launch and branding, sign-in and logout, Home, Details, favourites, Profile, offline mode with reconnection, and persistence across app and phone restarts.
- **Not covered:** this is a preview build for testing, not a Play Store release. iOS was not built.

**Typed routes:** Expo generates the route types (`.expo/types/router.d.ts`, gitignored) when the dev server starts. Run `npm start` once after cloning or after changing routes, so that `npm run typecheck` checks routes strictly.

## Testing and quality

### Quality checks

| Check | Command | Last result (T43, 2026-12-15) |
|---|---|---|
| Unit, component and integration tests | `npm test` | **75 suites, 1249 tests, all passing** |
| Coverage | `npm test -- --coverage` | Statements 98.54% · Branches 97.05% · Functions 97.86% · Lines 98.72% |
| Lint | `npm run lint` | 0 problems |
| Type check | `npm run typecheck` (`tsc --noEmit`) | No errors |
| Android bundle | `npx expo export --platform android` | Exports successfully |
| Expo project health | `npx expo-doctor` | 20/20 checks passed |
| SDK-compatible versions | `npx expo install --check` | Dependencies are up to date |

The table shows automated checks only. Behaviour on a real phone is checked by hand with the [Manual QA checklist](#manual-qa-checklist-physical-phone). There is no CI pipeline; the checks are run locally.

### Tools

- **Jest 30** with the **`jest-expo`** preset. Tests run as iOS by default and switch to Android where behaviour differs.
- **React Native Testing Library 14** (with its `test-renderer` peer) for components. Elements are queried by role and accessible name, the way a screen reader finds them.
- **`expo-router/testing-library`** (`renderRouter`) for integration tests that render the real routes, root layout, Redux store and listeners.
- **Native modules** are replaced by their official Jest mocks (AsyncStorage, NetInfo) or a small shared mock (`src/test-utils/secure-store-mock.ts` for SecureStore).
- **Reanimated** runs its real JS implementation, set up as its testing guide describes (`test/jest-resolver.js`, `test/jest-setup-after-env.ts`). Animation tests advance Jest's fake timers and read the actual animated scale. This checks timing and end states, not how an animation looks on a phone.
- **The network is always stubbed** with fixtures copied from real API responses (`src/features/discovery/__fixtures__/`). No test calls a live API.
- **CSS imports** are mapped to an empty stub (`test/style-mock.js`), so components that import the theme can be tested.

Test files are named `*-test.ts(x)` and live in `__tests__/` folders next to the code they test. Jest treats **every** file in a `__tests__/` folder as a suite, so shared helpers go in `src/test-utils/` or a `__fixtures__/` folder.

### Commands

```bash
npm test                                                    # run every suite once
npm test -- --coverage                                      # also print a coverage table (HTML report: coverage/lcov-report/index.html)
npm test -- src/features/auth/__tests__/validation-test.ts  # one file
npm test -- src/features/offline                            # every suite under a folder
npm test -- -t "never overwrites"                           # only tests whose name matches
npx jest --watch                                            # re-run affected tests while editing
```

- **Coverage:**
  - `coverage/` is gitignored;
  - it is collected from every file under `src/` except tests, fixtures and test helpers, so a file no test imports still shows up, as 0%;
  - there is deliberately no coverage threshold.
- **Speed and Jest warnings:**
  - Jest uses half the CPU cores (`maxWorkers: "50%"`), because each worker is a full React Native test environment. One worker per core ran out of memory on an 8 GB PC.
  - A warm run takes about 20 s on an idle machine, and much longer under heavy load.
  - The first run after installing dependencies or changing the Jest config re-transforms every file and is slower. If a heavy suite times out then, run it again; warm runs must pass.
  - Jest may print "A worker process has failed to exit gracefully". The tests have passed, and a run in a single process with `--detectOpenHandles` finds no open handles. It is teardown timing under load.

### What the tests cover

- **Unhappy paths:** failures, races and invalid data are tested as deliberately as the happy paths.
- **Offline rules** are tested end to end on the real store, listeners and (mocked) storage. For example, after a failed refresh the saved lists and favourites are compared byte for byte.

<details>
<summary><strong>Suites by area</strong> (click to expand)</summary>

**Validation**
- `src/features/auth/__tests__/validation-test.ts`: Login and Registration rules.
  - Required fields and whitespace-only input.
  - Username length 3–30 at both boundaries, after trimming.
  - Email format.
  - The 8-character registration password, measured untrimmed (no minimum on login), and an exact confirmation match.
  - No input mutation, and no password in any message.
- `src/features/auth/__tests__/registration-notice-test.ts`: the route params Login accepts after registration (no stale or forged notices).

**API data and normalisers**
- `src/features/discovery/__tests__/normalizers-test.ts`, `discovery-id-test.ts`: real Spaceflight News and NASA APOD responses (current HTML and legacy formats) normalised into one `DiscoveryItem`.
  - Missing images become `null`; items without an ID or title are dropped; duplicates are removed.
  - HTML becomes plain text, and images must be HTTPS.
  - An APOD video never uses its page or embed URL as a picture.
  - Optional fields get safe fallbacks, and malformed input of any shape never throws.
  - Discovery IDs round-trip, and anything malformed is rejected.
- `src/features/discovery/api/__tests__/news-api-test.ts`, `apod-api-test.ts`: the RTK Query endpoints with a stubbed `fetch`.
  - Request URLs and argument clamping, and the UTC APOD date window.
  - Empty vs. invalid lists, and mismatched single items.
  - Invalid IDs and dates rejected without a request.
  - HTTP, non-JSON, network and timeout errors mapped without keeping response bodies.
  - Cache tags, and an APOD outage not affecting news.
- `src/features/auth/api/__tests__/auth-api-test.ts`: DummyJSON login, registration and current-user endpoints. No tokens or passwords in Redux; safe error messages.
- `src/services/api/__tests__/app-error-test.ts`, `base-api-test.ts`, `src/services/__tests__/config-test.ts`:
  - errors mapped to user messages, never bodies or stack traces;
  - the shared 15 s timeout, including React Native's abort behaviour;
  - the central HTTPS base URLs.

**Favourites**
- `src/features/favourites/__tests__/favourites-slice-test.ts`:
  - add, remove and toggle, with no duplicates;
  - newest first, with a stable order for items saved at the same instant;
  - changes ignored before hydration, and per-user isolation;
  - the stored format: per-user key, round trip, corrupt lists, wrongly typed or non-object items rejected, unknown fields dropped.
- `src/features/favourites/__tests__/favourites-persistence-test.ts`, `src/services/storage/__tests__/local-storage-test.ts`: persistence on the real store.
  - Restore after sign-in and on launch.
  - Kept on logout (including the real logout thunk), with separate lists per user.
  - Failed writes, and an unreadable list that is never overwritten.
  - Races: slow reads after a user switch or logout, and overlapping writes applied in order.
- `src/features/favourites/components/__tests__/favourite-button-test.tsx`: the heart.
  - Labels, selected state and the 48 dp target.
  - Disabled until favourites are loaded.
  - Saved under the user's key, and every heart for an item stays in sync.
- `src/features/favourites/components/__tests__/favourite-button-animation-test.tsx`: the heart animation.
  - Adding pops and removing dips; both settle at normal size.
  - State, label and selected look change at once.
  - Five rapid taps end at normal size in the correct state.
  - No size change with reduce motion on.
- `src/features/favourites/components/__tests__/favourites-list-test.tsx`: the Favourites list. Loading, empty with Explore, read error, removal, and no network.
- `src/__tests__/favourites-flow-test.tsx`, `favourites-tab-flow-test.tsx`: the same on the real routes, across Home, Details, the Favourites tab, logout and login.

**Feed cache (offline-first)**
- `src/features/offline/__tests__/feed-cache-test.ts`: the stored record.
  - One versioned key per source; only valid, non-empty lists are saved.
  - All-or-nothing validation on load.
  - Corrupt JSON and storage failures are reported without throwing.
  - Sources are independent.
- `src/features/offline/__tests__/feed-cache-persistence-test.ts`: write-on-success.
  - Only fulfilled, valid, non-empty lists are written. Failures, empty and invalid responses never touch the saved list.
  - News and APOD are independent.
  - An older request that finishes late can't overwrite a newer list.
  - Lists that arrive during a slow write collapse into one write of the newest.
  - A failed write leaves Redux unchanged.
- `src/features/offline/__tests__/feed-cache-slice-test.ts`, `feed-cache-hydration-test.ts`: the in-memory copy and launch hydration. Read-only, per source; a late read never replaces a newer list; it never blocks session restore.
- `src/features/discovery/hooks/__tests__/use-discovery-feed-test.tsx`, `src/features/discovery/components/__tests__/home-cold-start-test.tsx`, `src/__tests__/home-cached-feed-flow-test.tsx`: the live vs. saved list on Home, the "Last updated" label, and no premature error or empty state while the saved list is still loading.
- `src/features/offline/__tests__/reconnect-refresh-test.ts`: what counts as a reconnection (`false → true` only), one refresh per source, only while signed in. Failures keep the saved lists.
- `src/__tests__/offline-refresh-failure-flow-test.tsx`: refresh failures end to end.
  - The saved lists and favourites stay unchanged byte for byte.
  - Each section gets its own notice; empty responses are not failures.
  - Retry and pull-to-refresh clear the notice.

**Connectivity and offline banner**
- `src/features/offline/__tests__/connectivity-slice-test.ts`, `connectivity-listener-test.tsx`, `use-is-online-test.tsx`: NetInfo mapped to online, offline or unknown; one idempotent subscription; events after cleanup ignored.
- `src/features/offline/__tests__/offline-banner-test.tsx`: the banner.
  - Shown only when offline: not online, not unknown.
  - Warning colours, the `wifi-off` icon, and one polite live alert.
  - On iOS, announced once per appearance, and again after a reconnection. On Android, left to the live region.
- `src/__tests__/offline-banner-flow-test.tsx`, `connectivity-monitoring-flow-test.tsx`: exactly one banner on every signed-in screen and none on the auth screens, driven by real NetInfo events.
- `src/features/discovery/hooks/__tests__/use-discovery-item-offline-test.tsx`, `src/__tests__/offline-details-flow-test.tsx`: Details offline from saved lists and favourites; "Not available offline" without a request; loading by itself on reconnection.
- `src/features/offline/components/__tests__/last-updated-notice-test.tsx`: the "Last updated" text.
- `src/features/offline/components/__tests__/refresh-failed-notice-test.tsx`: the refresh-failed notice. Fixed text, one polite alert, the warning icon, and Retry kept outside the alert so it stays reachable.

**Components**
- `src/components/ui/__tests__/button-test.tsx`, `icon-button-test.tsx`, `text-field-test.tsx`, `icon-test.tsx`: presses, disabled/loading/selected states, 48 dp touch targets, variant colours, button labels that wrap instead of being cut off, focus and error outlines, field errors announced on iOS and through a live region on Android, the password visibility toggle, and screen-reader labels.
- `src/components/ui/__tests__/screen-test.tsx`, `card-test.tsx`, `state-views-test.tsx`, `src/components/__tests__/themed-components-test.tsx`: safe-area edges, max width, scrolling, loading/error/empty states, and theme tokens.
- `src/constants/__tests__/theme-contrast-test.ts`: WCAG AA contrast (≥ 4.5:1) of every text colour on every surface in both palettes, and of `onPrimary` on `primary`.
- `src/features/discovery/components/__tests__/discovery-card-test.tsx`: the discovery card.
  - Title, summary and badges.
  - The image placeholder: missing image, failed load, reused card.
  - A separate favourite heart, one accessible button with a descriptive label, and missing optional fields.
- `src/features/discovery/components/__tests__/discovery-card-press-test.tsx`: the card press animation.
  - Shrinks while pressed, and returns to normal size on release and after a cancelled press.
  - A full press opens Details exactly once.
  - The label, hint, role and 48 dp target are unchanged.
  - The heart neither opens Details nor shrinks the card.
  - No size change with reduce motion on.
- `src/features/discovery/components/__tests__/news-feed-test.tsx`, `apod-highlight-test.tsx`, `discovery-details-test.tsx`, `src/features/profile/components/__tests__/greeting-test.tsx`, `profile-details-test.tsx`: Home sections, Details content and the Profile screen, in each of their states.
- `src/features/auth/components/__tests__/login-form-test.tsx`, `register-form-test.tsx`: inline validation, exact requests, loading states, friendly errors, and the password cleared after each attempt.

**Auth, session and navigation**
- `src/features/auth/__tests__/auth-slice-test.ts`, `session-storage-test.ts`, `session-restore-test.ts`, `session-validation-test.ts`, `logout-test.ts`:
  - the SecureStore session: round trip, corrupt data deleted, write ordering, `replaceSession`;
  - launch restore: a storage failure never becomes "signed out";
  - the background token check: refresh only on 401, sign out only on 401/403;
  - logout order.
- `src/store/__tests__/store-test.ts`, `hooks-test.tsx`, `devtools-test.ts`, `src/features/discovery/hooks/__tests__/use-discovery-item-test.tsx`, `src/services/__tests__/browser-test.ts`, `src/utils/__tests__/format-date-test.ts`:
  - store setup;
  - DevTools redaction of passwords and tokens;
  - the Details resolver;
  - the in-app browser (HTTPS only);
  - date formatting.
- `src/__tests__/login-flow-test.tsx`, `registration-flow-test.tsx`, `logout-flow-test.tsx`, `session-restore-flow-test.tsx`, `session-validation-flow-test.tsx`, `navigation-test.tsx`, `details-flow-test.tsx`, `home-feed-flow-test.tsx`, `auth-screen-layout-test.tsx`: the real routes end to end.
  - Sign-in, simulated registration and logout.
  - Launch with a saved session.
  - The auth guard and deep links.
  - Details by ID, and Home's independent sections.

</details>

### What still needs a device

Jest can't reproduce real connectivity changes, the keyboard, scrolling, safe-area insets, native image caching, screen-reader speech, or how animations look and feel. Check those by hand with the [Manual QA checklist](#manual-qa-checklist-physical-phone) and the [Offline verification checklist](#offline-verification-checklist), in Expo Go.

### End-to-end flow (Maestro, optional, not yet run)

> **Status: written but not run.** The flow file exists, but no run has been recorded: it needs an Android emulator or a USB-debugging device, which weren't used for this project. **No Maestro result is claimed.**

[Maestro](https://docs.maestro.dev/) drives the real app by tapping and reading the screen, the way a user would. Orbitly has **one** optional flow, `.maestro/login-and-favourite.yaml`. It is meant as evidence for the main journey, not a full test of the app; the Jest suites above remain the main safety net.

**What the flow is written to verify:**

1. **Fresh start.** It opens Orbitly in Expo Go. If a saved session goes straight to Home, it logs out first, so the login screen is always used.
2. **Login.** It signs in with the DummyJSON demo account (`emilys` / `emilyspass`) and checks that the tabs replace the Login screen.
3. **Home.** It waits for the news feed (the live list, or the saved list) and opens the first news card.
4. **Details.** It checks that Details shows the **same** title as the card that was tapped.
5. **Favourite.** It waits until the heart is enabled and taps it, then checks that the heart's accessibility label changes from `Add "…" to favourites` to `Remove "…" from favourites`.
6. **Favourites tab.** It goes back, opens the Favourites tab, and checks that the newest favourite has exactly that title and shows a saved heart.

**How it stays repeatable:**

- **Titles.** Live news changes, so the flow never hard-codes a title. It copies the title it opened and compares strings in JavaScript. Titles are never used as Maestro `text:` selectors, because Maestro treats those as regular expressions and titles often contain `(`, `?` or `.`.
- **Existing favourites.** Favourites persist per user on the device. If the article is still saved from an earlier run, the flow removes it first, so the "add" action is always performed and checked.
- **App data.** The flow never clears app data. `launchApp: clearState` would wipe Expo Go itself.
- **After a run.** The favourite stays saved, and the app stays signed in.

**Prerequisites:**

- **Maestro CLI** and **Java 17+** (`java -version`). On Windows, use the native install:
  1. Download `maestro.zip` from the [latest release](https://github.com/mobile-dev-inc/maestro/releases/latest/download/maestro.zip).
  2. Extract it, for example to `C:\maestro`.
  3. Add `C:\maestro\bin` to your user `PATH` (System Properties → Environment Variables).
  4. Open a new terminal and run `maestro --version`.
  - On macOS/Linux: `curl -fsSL "https://get.maestro.mobile.dev" | bash`.
  - See the [install guide](https://docs.maestro.dev/maestro-cli/how-to-install-maestro-cli).
- **Device:** an Android emulator (Android Studio → Device Manager) or a USB-debugging device, visible in `adb devices`. Keep the on-screen keyboard enabled; the flow closes it with the Back key after typing.
- **Network:** internet access for DummyJSON (login) and the Spaceflight News API (the feed).

**Run it:**

```bash
npx expo start          # in one terminal; press "a" to install/open Expo Go on the emulator once
maestro test .maestro/login-and-favourite.yaml
```

- **App URL.** The flow opens `exp://127.0.0.1:8081`. Expo CLI forwards that port to the emulator when you press `a`.
- **Physical device, or a different port.** Pass the URL Expo prints, e.g. `maestro test -e EXPO_URL=exp://192.168.1.20:8081 .maestro/login-and-favourite.yaml`.
- **Other credentials.** Override them with `-e USERNAME=… -e PASSWORD=…`.

**A successful run** would end with every step green and `[Passed] login-and-favourite`, and the article it opened would appear first on the Favourites tab.

**Common reasons for a failure that isn't an app bug:**

- **DummyJSON unreachable.** The login error banner stays on screen, and the wait for the tabs times out.
- **Spaceflight News unreachable** with no saved list yet. Home shows the error state instead of cards, and the wait for a card times out. After one successful load the saved list is used instead.
- **Metro not running, or the wrong URL.** Expo Go shows a connection error. Check `npx expo start` and `EXPO_URL`.
- **First bundle too slow.** The flow allows 2 minutes for the first JavaScript bundle. Run it again once the bundle is cached.
- **Expo Go prompts.** Expo Go may show its own prompts on first use (the developer-menu introduction is dismissed automatically). Dismiss any other prompt once by hand and run the flow again.

## Manual QA checklist (physical phone)

Run this on a real phone with **Expo Go**. No emulator is needed.

**Setup:**
1. On the computer, run `npm start` (the phone and computer on the same Wi-Fi network).
2. Scan the QR code with Expo Go (Android) or the Camera app (iOS).
3. Use the demo account **`emilys` / `emilyspass`**.

**How to read this list:**
- **Net** says whether the phone needs internet for that step.
- **State** says what the app must already have: *fresh* = signed out; *signed in*; *cached* = Home has loaded online at least once since the app was installed.
- Report each item as pass or fail. For a failure, say what you saw.

### Sign-in, registration and session

| # | Net | State | Steps | Expected |
|---|---|---|---|---|
| 1 | Yes | Fresh | Open Orbitly. | The splash screen, then Login. No flash of Home. The demo account is shown on the Login card. |
| 2 | No | Fresh | Tap **Sign in** with both fields empty. | "Username is required." and "Password is required." under the fields. No request is made. With VoiceOver or TalkBack on, the errors are read out. |
| 3 | Yes | Fresh | Sign in as `emilys` with a wrong password. | The banner "Incorrect username or password." The password field is emptied; the username stays. |
| 4 | Yes | Fresh | Tap the eye icon in the password field, then sign in with `emilys` / `emilyspass`. | The password becomes visible, then hidden again. While signing in, the button shows a spinner and can't be pressed twice. Home opens with "Hello, Emily". |
| 5 | Yes | Fresh | Tap **Create an account**, submit empty, then fill every field validly (password 8+ characters, matching confirmation) and submit. | Inline errors for each empty field. After a valid submit, the app returns to Login with the username filled in and the notice "Registration request sent", which explains that DummyJSON doesn't save the account. It does **not** sign in. |
| 6 | No | Signed in | Close Orbitly completely (swipe it away) and reopen it. | It opens directly on Home, still signed in, without showing Login. |
| 7 | Yes | Signed in | Open the **Profile** tab and tap **Log out**. | Profile shows the avatar (or a user icon), "Emily Johnson", @emilys and the email. Logging out returns to Login. Reopening the app shows Login. |

### Home, Details and favourites

| # | Net | State | Steps | Expected |
|---|---|---|---|---|
| 8 | Yes | Signed in | Look at Home and pull down on the list. | The greeting, then the featured Astronomy Picture of the Day, then "Space news" cards (image or placeholder, News badge, title, date, summary, heart). Pulling down shows the spinner and keeps the cards visible. |
| 9 | Yes | Signed in | Tap a news card, then **Read full article**; close the browser and go back. | Details shows the full title, image, source, date, author and summary. The article opens in an in-app browser. Back returns to Home. |
| 10 | Yes | Signed in | Tap the featured picture of the day. | Details shows the picture, its date and credit, and **Open on NASA**. A video entry shows a still frame and a note that it is a video. |
| 11 | No | Signed in | On Details, tap the heart. Go back to Home. | The heart fills. The same card on Home shows a filled heart too. |
| 12 | No | Signed in | Open the **Favourites** tab. | The item is listed first, with "1 saved item · newest first" (or the current count). Tapping it opens Details. |
| 13 | No | Signed in | On the Favourites tab, tap the item's heart. | The item disappears at once. With nothing saved: "No favourites yet" with an **Explore** button that opens Home. |
| 14 | No | Signed in | Favourite two items, close the app completely, and reopen it. | Both favourites are still there, newest first. |
| 15 | Yes | Signed in | Favourite an item, log out, sign in again as `emilys`. | The favourite is still there (favourites are kept per user on this device). |

### Offline-first

Run sections **A–E** of the [Offline verification checklist](#offline-verification-checklist):
- **A.** Cold start in airplane mode: offline banner, saved lists with "Last updated", no errors.
- **B.** Details and Favourites offline; "Not available offline" for anything never saved.
- **C.** Automatic refresh after reconnecting.
- **D.** The refresh-failure notice. This needs a network where one host can be blocked; otherwise rely on the automated suite named there.
- **E.** Persistence after a restart.

Also check:

| # | Net | State | Steps | Expected |
|---|---|---|---|---|
| 16 | No | Signed in, cached | Turn on airplane mode while on Home. | The banner "You're offline — showing saved content" appears at the top of every signed-in screen (Home, Favourites, Profile, Details), not on Login. |
| 17 | No | Fresh | In airplane mode, try to sign in. | A friendly network error banner; the app stays on Login. No crash. |

### Accessibility and layout

| # | Net | State | Steps | Expected |
|---|---|---|---|---|
| 18 | Yes | Signed in | Set the phone's font size to the largest (Settings → Display / Accessibility) and look at Login, Home, Details and the Favourites empty state. | Text grows. Button labels wrap instead of ending in "…". Nothing is cut off at the sides, and the screens scroll. |
| 19 | Yes | Signed in | Turn on TalkBack (Android) or VoiceOver (iOS) and swipe through Home and one card. | Each card is read as one button with its source, title, publisher (news) and date; the heart is a separate "Add … to favourites" button. Tabs are read as tabs with the selected one. |
| 20 | No | Signed in | Tap small controls: hearts, the password eye icon, tab buttons. | Each is easy to hit (at least about a fingertip wide). Tapping a card's heart never opens Details. |
| 21 | Yes | Signed in | *(Optional, bonus)* Press and hold a Home card, then release. On Details, tap the heart to add, then again to remove; then tap it quickly several times. If possible, turn on the phone's "Remove animations" / "Reduce motion" setting, **restart Orbitly**, and repeat. | The card shrinks a little while held and eases back; releasing opens Details. The heart briefly grows when added and shrinks when removed, then returns to normal size; after fast taps it ends at normal size, filled only if saved. With reduced motion, nothing moves, but the filled circle and labels still change. |

**Not covered here:**
- tablets and emulators (not used by choice);
- the optional Maestro flow, which needs an emulator or a USB-debugging device;
- the installed app icon and native splash screen. Expo Go shows its own icon, so these were checked on the installed APK instead (T45; see [Android APK](#android-apk-eas-preview-build)).

## Key decisions

1. **No custom backend for this assignment.**
   - The app calls the public APIs directly and keeps its data on the device (SecureStore and AsyncStorage). The assignment scope doesn't include a server, and DummyJSON provides authentication.
   - Base URLs and endpoints are isolated, so a future backend can replace them (see [Future backend](#future-nodejs-backend)).
2. **Expo Router instead of adding React Navigation directly.** Expo Router is built on React Navigation and already provides typed routes, file-based stacks and tabs, and `Stack.Protected` auth guards. A second navigation setup would duplicate it.
3. **RTK Query for server data, slices for client data.**
   - RTK Query provides caching, loading and error state and request de-duplication.
   - Session, favourites, connectivity and the saved feed are client state, kept in small, testable slices.
   - Endpoints whose arguments contain passwords or tokens are mutations, so those arguments never sit in Redux state.
4. **Custom write-on-success feed cache instead of `redux-persist`.** Only a valid, non-empty, successful response can update the offline cache. A failed refresh therefore can't replace good data, which is exactly what the offline requirement asks for.
5. **Split storage by sensitivity.**
   - Tokens and the minimal profile go in SecureStore (Keychain/Keystore), never in AsyncStorage, Redux or logs.
   - Non-sensitive favourites and the saved feed go in AsyncStorage.
   - A storage failure is never treated as "signed out".
6. **News-first Home with an independent APOD section.** The Spaceflight News API was reliable during development, while NASA's APOD service failed. Each section has its own request, cache and error state, so one outage doesn't break Home.
7. **Dark-first design (approved).** A space app reads best on a deep-space background, so dark is the default and the only active theme. The palette is fixed in code, so it's dark even in Expo Go. A matching light palette exists for a possible theme toggle.
8. **Honest simulated registration (approved).** DummyJSON can't create real accounts. After registering, Orbitly returns to Login with the username filled in and a notice explaining the limitation; it doesn't pretend the account exists. A future backend would add real accounts.
9. **One normalised `DiscoveryItem` model.** Screens, favourites and the cache don't depend on API-specific formats, so a future backend can replace the public APIs without rewriting the UI.
10. **Refresh on reconnection through our own listener.**
    - When connectivity changes from offline to online, a store listener refreshes the news and the picture once each, reusing the app's single NetInfo subscription.
    - RTK Query's `refetchOnReconnect` was not used. It refreshes whenever it's told the app is online (including at launch), and only for queries a screen currently subscribes to.
11. **NASA's APOD Basic API instead of the retired APOD API (approved).** `api.nasa.gov/planetary/apod` went offline on 1 December 2026. Its replacement needs no API key, so Orbitly has no key configuration at all.
12. **Shared, token-based components.**
    - Every screen is built from the same `Screen`, `Card`, `Button`, `IconButton`, `TextField` and state views, styled only with tokens from `theme.ts`.
    - Consistency, accessibility and touch-target rules are enforced in one place.
    - All icons go through one `Icon` component, so the icon package can be swapped in one file.
13. **Accessibility is part of each component, not an afterthought.**
    - 48 dp minimum targets, roles, labels and states on every control, and polite alerts for errors and the offline banner.
    - WCAG AA contrast is guarded by a test.
    - A card and its heart are separate, never nested, controls.
14. **Motion is cosmetic and optional.**
    - The bonus animations only add feedback: the favourite state always comes from Redux, every animation ends at normal size, and nothing waits for an animation.
    - They are skipped when the reduce-motion setting is on, so nothing depends on motion.

The decisions are also tracked in `CLAUDE.md` §10.

## Future Node.js backend

This assignment does **not** include a custom backend. Later, a Node.js/Express backend (PostgreSQL or MongoDB) could add:

- server-side authentication and real user accounts (replacing the simulated registration);
- aggregation and caching of NASA and news data;
- favourites synced across devices.

API base URLs and endpoint definitions are kept in dedicated modules (`src/services/config.ts`, `src/features/*/api/`), so the app could switch to that backend by changing URLs, endpoints and normalisers, without rewriting screens or slices.

## Academic information

- **Module:** IN3210 – Mobile Applications Development
- **Assignment:** Assignment 2 – Build Your Own Discovery App
- **Domain:** Space & Science (index last digit 7)
- **Mandatory twist:** Offline-first (index second-last digit 0)
- **AI assistance:** see [`AI_USAGE.md`](./AI_USAGE.md)

## License

See [`LICENSE`](./LICENSE). It is currently the MIT license file inherited from the Expo project template.
