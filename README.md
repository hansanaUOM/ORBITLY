# 🪐 Orbitly – Space & Science Explorer

> **Explore Beyond the Ordinary.**

Orbitly is a cross-platform mobile app (Android & iOS) built with **Expo** and **React Native** for exploring astronomy pictures, spaceflight news and scientific discoveries. You can save the discoveries you like and keep browsing them **offline**.

> **Project status:** all mandatory features, including the offline-first twist, are implemented and covered by automated tests (see [Testing](#testing)). Branding (T41) and the bonus Reanimated interactions (T42) are done. Remaining work is finalisation: screenshots, documentation, the release build and the demo video (tasks T43–T46 in [`IMPLEMENTATION_PLAN.md`](./IMPLEMENTATION_PLAN.md)). On-device checks are listed in the [Manual QA checklist](#manual-qa-checklist-physical-phone).

---

## Contents
1. [Overview](#overview)
2. [Features](#features)
3. [Offline-first](#offline-first-mandatory-feature)
4. [Tech stack](#tech-stack)
5. [External APIs](#external-apis)
6. [Architecture](#architecture)
7. [Getting started](#getting-started)
8. [Testing](#testing)
9. [Manual QA checklist](#manual-qa-checklist-physical-phone)
10. [Screenshots](#screenshots)
11. [Key decisions](#key-decisions)
12. [Future backend](#future-nodejs-backend)
13. [Academic information](#academic-information)

---

## Overview

Space news and astronomy imagery are spread across many sources and usually need a constant connection to read. Orbitly brings astronomy pictures and spaceflight news into one place, lets users keep the discoveries they care about, and keeps that content available when the connection drops (in flight, on poor mobile data, or in remote areas).

## Features

| Feature | Status |
|---|---|
| Navigation: separate auth flow, bottom tabs (Home, Favourites, Profile), Home → Details stack with typed route params | Implemented |
| Login/registration form validation rules (pure, tested) | Implemented |
| DummyJSON auth API layer: login, simulated registration, current user (RTK Query; tokens kept out of Redux) | Implemented |
| Login screen: validation, DummyJSON sign-in, session saved to SecureStore before entering the app, friendly errors, demo-account hint | Implemented |
| Registration screen: validation, simulated DummyJSON registration, return to Login with the username pre-filled and an honest notice | Implemented |
| Secure session storage service (Keychain / Keystore via `expo-secure-store`) | Implemented |
| Session restore on launch (offline, splash kept until checked, retry on storage errors) | Implemented |
| Logout: deletes the saved session from SecureStore first, then signs out and clears the API cache; stays signed in with a retry if deletion fails | Implemented |
| Spaceflight News API layer: latest articles and single article by ID (RTK Query; validated, normalised to `DiscoveryItem`, typed errors) | Implemented |
| NASA APOD API layer (APOD Basic API, no key): recent pictures and one picture by date (RTK Query; validated, normalised, typed errors) | Implemented |
| Discovery card: image with placeholder, News/APOD badge, title, date, summary, favourite heart, one accessible button (Home and Favourites) | Implemented |
| Home: Spaceflight News feed (cards, loading, error with Retry, empty state, pull-to-refresh; tapping a card opens its details route by ID) | Implemented |
| Home: "Hello, <first name>" greeting and a featured NASA Astronomy Picture of the Day (own loading, error with Retry, and empty state; independent of the news feed; tapping it opens its details route by ID) | Implemented |
| Loading, error (with retry) and empty states | Implemented (Home news and APOD, Details, Favourites) |
| Details screen (loaded by ID only; from the cache when possible, otherwise fetched): full content, image or placeholder, video still frame, "Read full article" / "Open on NASA" in the in-app browser (HTTPS links only), loading / retryable error / not-found states | Implemented |
| Favourites data layer: per-user Redux state with full item snapshots, saved to AsyncStorage, restored after sign-in or app restart, kept on logout | Implemented |
| Favourite toggle: a heart on every news card and on the Details screen (news and APOD), updating everywhere at once and saved per user | Implemented |
| Favourites tab: every saved news and APOD item, newest saved first, from local storage only (no network); the heart removes an item at once; tapping a card opens Details; "No favourites yet" with an Explore button to Home; a loading state while favourites load | Implemented |
| Connectivity monitoring: one NetInfo subscription at app start, mapped to online / offline / unknown in Redux (`useIsOnline()`) | Implemented |
| Offline banner: "You're offline — showing saved content" above every signed-in screen (Home, Favourites, Profile, Details) while the device is offline; hidden when online or still unknown | Implemented |
| Feed cache: the last successful news and APOD lists saved to the device (write-on-success only) | Implemented |
| Saved lists on Home: loaded at launch, shown per section when live data isn't available (offline, failure, empty response) with "Saved news · Last updated …"; works on an offline cold start | Implemented |
| Offline Details: items from Home's lists, the saved feed or favourites open fully offline without a request; anything else says "Not available offline" (no waiting for a timeout) | Implemented |
| Auto-refresh on reconnect: when the device comes back online, the news and APOD refresh once each, automatically; saved content stays on screen until the new data arrives | Implemented |
| Refresh-failure notice: if updating the news or the APOD fails while their cards are shown, a small "Couldn't update … You're still viewing saved content." notice with Retry appears above that section only; the cards, saved lists and favourites stay as they are (not shown while offline, where the banner applies) | Implemented |
| Profile tab: name, username, email, avatar with fallback icon | Implemented |
| Space-themed design tokens (colours, spacing, radii, typography), dark by default | Implemented |
| Feather icons via a shared `Icon` component | Implemented |
| Reusable accessible controls: `Button`, `IconButton`, `TextField` | Implemented |
| Reusable layout components: `Screen` (safe area, tablet max width), `Card`, `LoadingState`/`ErrorState`/`EmptyState` | Implemented |
| **Bonus (T42): smooth Reanimated interactions.** The favourite heart pops when an item is added and dips when it is removed, then settles. Discovery cards shrink slightly while pressed. Both respect the system "reduce motion" setting. | Implemented |

## Offline-first (mandatory feature)

Orbitly is designed to work **offline-first**:

1. **Online:** discovery content is fetched from the public APIs.
2. **Cache on success only:** the last *successful, valid* list is saved on the device. A failed, empty or malformed response **never** overwrites it.
3. **Offline banner:** a banner appears as soon as the device loses connectivity.
4. **Offline browsing:** the previously loaded list and its details are still available, with a "Last updated" time.
5. **Offline favourites:** favourites are stored as full snapshots on the device, so they open without internet and survive restarts.
6. **Auto-refresh:** when connectivity returns, the feed refreshes automatically.
7. **Safe failure:** if the refresh fails, the cached list and favourites stay as they are, and a non-blocking "Couldn't update …" notice with Retry appears above the affected section (news and APOD separately).

> The app can only show content that has been downloaded at least once. It cannot fetch new information without a connection.

```
 NetInfo ──► connectivity slice ──► Offline banner / reconnect refetch
                                         │
 RTK Query request ──success+valid──► Redux cache ──► AsyncStorage feed cache
          │                                                  ▲
          └──failure──► keep existing cache ──────────────────┘ (untouched)
```

*Status: Implemented (T30–T36).*

**When the "Couldn't update" notice appears (T36).** It appears above a section (news or APOD) only when all of these are true:
- the section is showing cards (its saved list, or content loaded earlier);
- its latest request failed (server error, invalid response, or a network error);
- the device is known to be online.

It never replaces the cards and never shows technical error details. Retry, pull-to-refresh or the next successful refresh removes it. It is **not** shown:
- while offline (the offline banner explains that instead);
- while connectivity is still unknown;
- while a refresh is running;
- after a valid empty response (the saved list simply stays);
- when the section has nothing to show (its full error state with Retry appears instead, as before).

### Offline verification checklist

A manual check on a real device (Expo Go is fine). Sign in first (demo account below).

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

## Tech stack

| Area | Technology | Status |
|---|---|---|
| Framework | Expo SDK 58, React Native 0.88, React 19, TypeScript (strict) | Installed |
| Navigation | Expo Router (file-based, built on React Navigation), protected routes, JS tabs, typed routes | Implemented |
| Images | `expo-image` (memory and disk cache for offline pictures) | Implemented |
| Animation | `react-native-reanimated` 4 | Installed (used by navigation; not used directly by app code) |
| State / data fetching | Redux Toolkit 2 + RTK Query, React Redux 9 | Implemented: store and listeners, auth, news and APOD endpoints, shared 15 s request timeout and `AppError` mapping |
| Secure storage | `expo-secure-store` | Implemented (session: tokens and minimal profile) |
| Local storage | `@react-native-async-storage/async-storage` 2.2.0 | Implemented (favourites and the offline feed cache) |
| Connectivity | `@react-native-community/netinfo` 12.0.1 (included in Expo Go) | Implemented (online/offline/unknown state, offline banner, refresh on reconnect) |
| Icons | Feather (`@react-native-vector-icons/feather`, works in Expo Go) | Implemented |
| Linting | ESLint 9 flat config (`eslint-config-expo`) | Configured |
| Testing | Jest 30 (`jest-expo`) + React Native Testing Library 14 | Configured |

## External APIs

| API | Used for | Auth / key |
|---|---|---|
| [DummyJSON](https://dummyjson.com/docs/auth) | Login (`/auth/login`), current user (`/auth/me`), token refresh, simulated registration (`/users/add`) | None |
| [Spaceflight News API v4](https://api.spaceflightnewsapi.net/v4/docs/) | Space news articles (`/v4/articles/`, `/v4/articles/{id}/`) | None |
| [NASA APOD Basic API](https://api.nasa.gov/assets/files/apod/APOD-APIs-and-RSS-info.pdf) | Astronomy Picture of the Day (`science.nasa.gov/wp-json/wp/v2/apod-basic`: recent list by date range, one entry by date) | None |

API responses are validated and normalised into a single `DiscoveryItem` app model, so screens don't depend on the response format of any particular API.

> ⚠️ NASA retired the original APOD API (`api.nasa.gov/planetary/apod`) on 1 December 2026; it returned HTTP 503 during development checks. Orbitly uses NASA's replacement **APOD Basic** JSON API, which needs no API key. APOD is still a separate section with its own error and cache handling, so the news feed keeps working if APOD is unavailable.

## Architecture

Layers:

```
Screens (src/app, Expo Router)        ← thin route files
   │ use hooks / selectors
Feature modules (src/features/*)      ← components, slices, RTK Query endpoints, normalisers
   │
Store (src/store)                     ← Redux Toolkit store + RTK Query middleware + listeners
   │
Services (src/services)               ← config/base URLs, base query, secure & local storage wrappers
   │
Public APIs (DummyJSON, Spaceflight News, NASA APOD)   → future: Orbitly Node.js backend
```

### Folder structure


```
src/
  app/            routes: _layout.tsx (Provider + auth guard), (auth)/, (app)/(tabs)/, (app)/discovery/[id].tsx
  features/discovery/ components/news-feed.tsx (Home news list: loading/error/empty/pull-to-refresh),
                  components/apod-highlight.tsx (featured APOD), components/discovery-image.tsx (shared picture),
                  components/discovery-details.tsx + discovery-item-view.tsx (Details), hooks/use-discovery-item.ts
                  (ID → item: cache first, then fetch),
                  types.ts (DTOs + DiscoveryItem), discovery-id.ts (news-41423 / apod-2026-12-13),
                  normalizers.ts (validate + normalise news and APOD), __fixtures__/ (real API responses),
                  api/news-api.ts, api/apod-api.ts (Spaceflight News and NASA APOD RTK Query endpoints),
                  components/discovery-card.tsx (card for Home and Favourites)
  features/auth/  auth-slice.ts, types.ts (auth status, user profile, Session), validation.ts (form rules),
                  session-storage.ts (save/load/clear session in SecureStore),
                  session-restore.ts (launch restore), session-validation.ts (online check + refresh),
                  logout.ts + use-logout.ts (logout),
                  auth-parsers.ts (runtime validation), api/auth-api.ts (DummyJSON endpoints)
  features/profile/ components/profile-details.tsx, profile-avatar.tsx (Profile tab UI)
  services/config.ts  API base URLs (no API keys needed)
  services/browser.ts in-app browser (expo-web-browser), HTTPS-only link check
  services/storage/ local-storage.ts (typed JSON in AsyncStorage, never secrets)
  features/favourites/ components/favourite-button.tsx (heart toggle), favourites-slice.ts (state + selectors),
                  favourites-persistence.ts (per-user save/restore),
                  favourites-storage.ts (key + validation of stored data),
                  components/favourites-list.tsx (Favourites tab)
  features/offline/ connectivity-slice.ts + connectivity-listener.ts + use-is-online.ts (NetInfo → online/offline/unknown),
                  feed-cache.ts (stored record), feed-cache-slice.ts, feed-cache-persistence.ts (write on success),
                  feed-cache-hydration.ts (load at launch), reconnect-refresh.ts (refresh on reconnection),
                  components/offline-banner.tsx, last-updated-notice.tsx, refresh-failed-notice.tsx
  services/api/     base-api.ts (single RTK Query API, 15 s timeout), app-error.ts (toAppError → { kind, message }),
                  query-errors.ts (safe endpoint errors)
  services/storage/ secure-storage.ts (thin expo-secure-store wrapper)
  components/     themed-text.tsx, themed-view.tsx
    ui/           icon, button, icon-button, text-field, screen, card, state-views (+ __tests__/)
  constants/      theme.ts (Orbitly design tokens)
  hooks/          use-theme.ts, use-color-scheme(.web).ts
  services/api/   base-api.ts (shared RTK Query API)
  store/          index.ts (store, setupStore, types), hooks.ts (typed hooks)
  utils/          format-date.ts (+ __tests__/)
  global.css      web font variables (from template)
assets/images/    Orbitly app icon, Android adaptive-icon layers, splash image, favicon, Login brand mark
scripts/          generate-brand-assets.js (regenerates every image in assets/images/)
```

### Navigation

```
src/app/_layout.tsx            Redux Provider + theme + auth guard (Stack.Protected)
├── (auth)/                    shown only when signed out
│   ├── login.tsx              /login
│   └── register.tsx           /register
└── (app)/                     shown only when signed in (Stack)
    ├── (tabs)/                bottom tabs with Feather icons
    │   ├── index.tsx          /            Home
    │   ├── favourites.tsx     /favourites
    │   └── profile.tsx        /profile
    └── discovery/[id].tsx     /discovery/news-41418   Details, pushed above the tabs
```

- **Auth flow:** the `(auth)` group (Login and Register) is only available while signed out, and the `(app)` group only while signed in. The guards read `auth.status` from Redux, so signing in or out switches flows automatically, and deep links into the app redirect to Login when signed out.
- **App flow:** bottom tabs **Home · Favourites · Profile** with Feather icons.
- **Details:** `/discovery/[id]` sits on top of the tabs and receives only an `id`, such as `news-41418`. The route and its `id` parameter are type-checked through Expo Router's typed routes.

### Authentication

**Sign-in (implemented, T13):**

1. The Login form validates the fields and shows errors inline.
2. It calls DummyJSON `POST /auth/login`, sending the password exactly as typed.
3. Inside the request handler, the session (tokens plus profile) is saved to SecureStore. Only after that succeeds is the user's profile returned, and `signedIn(user)` switches the app to the Home tabs.
4. If the session can't be saved, sign-in fails with a friendly message. The app never enters the signed-in area without a stored session.
5. Tokens never reach Redux. The password is cleared from the form after every attempt. Redux DevTools is configured to redact login, registration and current-user request arguments.

Demo account: `emilys` / `emilyspass`.

**Staying signed in (implemented, T15):**

1. On launch the splash screen stays up while Orbitly checks SecureStore for a saved session. This works offline and makes no network request.
2. If a session is found, the app opens on the Home tabs. If none is found, it opens on Login. Neither screen flashes first.
3. If the device's secure storage can't be read, Orbitly doesn't treat that as "signed out". It shows a "Try again" screen and keeps the saved session.
4. A 10-second safety timeout means the splash can never hang.
5. Only the user's profile is put into app state. Tokens stay in SecureStore.

**Checking the session online (implemented, T17):**

1. After a saved session has been restored, Orbitly checks it with DummyJSON (`GET /auth/me`) in the background. The app is already open, so the check never delays launch.
2. If the access token has expired (HTTP 401), Orbitly renews it with `POST /auth/refresh` and saves the new tokens to SecureStore. Nothing changes on screen.
3. If DummyJSON rejects the refresh token itself (HTTP 401/403), Orbitly logs out the normal way: the saved session is deleted first, then the app returns to Login.
4. **Being offline never signs you out.** Network errors, timeouts and server errors keep the saved session, which is checked again on the next launch.
5. A late answer can't undo a logout or overwrite a newer sign-in.

**Registration (implemented, T14): simulated by DummyJSON.**

1. The Register form validates all six fields, then calls `POST /users/add`.
2. DummyJSON returns a new user but **does not save it** (we checked that a newly added user can't log in).
3. Orbitly therefore returns to Login with the username pre-filled and a clear notice that the account wasn't saved, pointing to the demo account.
4. Registration never signs the user in, never creates a session, and never puts passwords in navigation parameters or app state.

**Profile and logout (implemented, T16):**

1. The Profile tab shows the signed-in user's avatar, full name, username and email, read from app state. If the picture is missing or fails to load, a user icon is shown instead.
2. **Log out** first deletes the saved session from SecureStore. Only after that succeeds is the user signed out and the API cache cleared, and the app returns to Login on its own.
3. If the session can't be deleted, the user stays signed in (the session still exists) and sees a friendly error with the option to try again. Repeated taps while logging out are ignored.
4. After logging out, reopening the app shows Login.

Access/refresh tokens and a minimal profile are stored **only** in `expo-secure-store` (iOS Keychain / Android Keystore), never in AsyncStorage or app state.

The user's first name is also shown on Home ("Hello, Emily").

### State management

**Implemented foundation (T08):**

- `src/store/index.ts` creates the Redux store with a `setupStore()` factory, so tests get a fresh store. `RootState` and `AppDispatch` are derived from it, and `useAppSelector`/`useAppDispatch` in `src/store/hooks.ts` are pre-typed.
- The store is provided to the whole app in `src/app/_layout.tsx`.
- `src/services/api/base-api.ts` is the single RTK Query API. Features add their endpoints to it with `injectEndpoints`.
- **Auth endpoints (`src/features/auth/api/auth-api.ts`):** `login`, `registerUser` and `getCurrentUser` are RTK Query **mutations**. RTK Query keeps a query's arguments in Redux state, and these endpoints take passwords or tokens. Each one validates the DummyJSON response and returns only the user's profile. Tokens from the login response stay inside the request handler (they go to SecureStore from T13), and server error bodies are replaced with safe messages.
- **Spaceflight News endpoints (`src/features/discovery/api/news-api.ts`):** `getNewsArticles({ limit })` and `getNewsArticle(id)` are RTK Query **queries** that return `DiscoveryItem`s, never raw API objects. A response that doesn't match the API contract is reported as an error ("unexpected response"), not as an empty list. Malformed articles are skipped. Every result is tagged (`NewsArticle`: `LIST` plus one tag per article), so the feed and an article can be refetched by invalidating their tags.
- The base query has no fixed base URL. Orbitly calls three different hosts (DummyJSON, Spaceflight News, NASA), so each endpoint uses a full URL from one config module. Pointing a feature at a future Orbitly backend only means changing those URLs.

**Why Redux Toolkit with RTK Query:**

- **RTK Query** handles API requests, caching, loading and error state, de-duplication and refetching, with much less boilerplate than hand-written thunks. Refreshing after a reconnection is done by Orbitly's own listener rather than RTK Query's `refetchOnReconnect` (see Key decision 10).
- **Slices** hold client state that isn't server data: auth session, favourites, connectivity, and the persisted feed cache.
- **Listener middleware** persists favourites and writes the feed cache only when a request succeeds. This makes "never overwrite the cache on failure" explicit and testable.
- `redux-persist` was not chosen, because it would persist the whole state automatically and make it harder to guarantee that tokens never reach AsyncStorage and that failed refreshes never replace good data.

### Design system

All styling comes from `src/constants/theme.ts`:

- **Colours:** a dark deep-space palette (default, background `#0B0D17`, nebula-violet primary `#8C7CFF`, cyan accent `#3DD6F5`) and a light palette with the same semantic keys (`background`, `surface`, `text`, `primary`, `warning`, …). Text colours meet WCAG AA contrast (≥ 4.5:1) on every background.
- **`Spacing`, `Radius`, `Typography`** (`display`, `title`, `heading`, `body`, `caption`, `label`) using system fonts.
- **`TouchTarget = 48`** for minimum touch-target size.
- `ThemedText` and `ThemedView` apply these tokens. The app is always dark, regardless of the phone's setting.
- **Controls:** `Button` (primary, secondary and ghost; loading and disabled states), `IconButton` and `TextField` (label, error message, password toggle). They enforce 48 dp touch targets, screen-reader labels and input outlines of at least 3:1 contrast.
- **Layout and states:** `Screen` handles safe areas and keeps content at a readable width on tablets. `Card` is the shared surface. `LoadingState`, `ErrorState` (with Retry) and `EmptyState` give every screen consistent loading, error and empty UI.
- **Branding:** the Orbitly emblem is a violet planet inside a tilted cyan orbit, with a small moon, on the deep-space background. It uses the palette's `primary`, `accent` and `text` colours. It appears as the app icon (including Android adaptive and themed icons), on the splash screen above an "Orbitly" wordmark, and on the Login screen. The images are generated by `node scripts/generate-brand-assets.js`, which needs no extra packages. The installed-app icon and the native splash can't be seen in Expo Go, which shows its own icon. They are checked on the release build (T45).
- **Motion (bonus, T42):** two short feedback animations built with Reanimated 4, both timed by the `Motion` tokens in `theme.ts`.
  - **Favourite heart:** pressing it pops the heart to 1.25× and back when adding, or dips it to 0.85× and back when removing (about 0.3 s in all).
    - The favourite is saved first, and the filled circle, label and selected state come from Redux. The animation never delays or decides what the heart shows.
    - Each tap replaces the running animation and every animation ends at normal size, so fast repeated taps can't leave the heart stuck.
    - It runs only when you press the heart, not when favourites load after sign-in, so lists don't flicker.
  - **Cards:** shrink to 0.97× while a finger is down and ease back on release, using the card button's own press-in/press-out. Press-out also fires when a press is cancelled (for example by scrolling), so a card never stays shrunk. The heart on a card is still a separate button and doesn't trigger the card.
  - **Reduced motion:** when the phone's "reduce motion" / "remove animations" setting is on, neither animation runs. The heart's filled circle and the card's existing dimming on press still show what happened. Reanimated reads this setting when the app starts, so changing it takes effect after the app is restarted.
  - **Performance:** the scale lives in a Reanimated shared value and is animated on the UI thread. There are no React state updates or re-renders per frame, and no new packages (Reanimated was already installed).
- **Icons:** all icons are rendered by one component, `src/components/ui/icon.tsx` (`<Icon name="star" color="accent" />`). Feather glyph names are type-checked and colours come from the palette. Using `@react-native-vector-icons/feather` (Expo's recommended replacement for the deprecated `@expo/vector-icons`) through a single component means the icon package can be swapped in one place.

### Accessibility and responsiveness

Audited in T39 by reading the source and with automated tests. Real devices were not used; see "Not yet checked on a device" below.

- **Touch targets:** every control is at least 48 × 48 dp.
  - Buttons, icon buttons (including the favourite heart and the password toggle) and text fields set `minHeight`/`minWidth` to `TouchTarget`.
  - Discovery and APOD cards are at least 48 dp tall, and tab items have `minHeight: 48`.
  - The heart on a card is a separate control next to the card's button, never nested inside it.
- **Screen readers:**
  - Every control has a role and a name. Cards are one button whose label includes the source, title and favourite state.
  - Toggles report `selected`, and disabled or busy controls report their state.
  - Decorative icons and pictures are hidden. Section titles are headers.
  - Loading is a busy progress indicator. Errors, the offline banner and refresh failures are polite alerts.
  - On iOS, which has no live regions, the offline banner and form field errors are announced once each time they appear. Field errors are queued, so all of them are read.
- **Contrast:** all text colours are at least 4.5:1 on every surface in both palettes (guarded by `theme-contrast-test.ts`), and input outlines are at least 3:1.
- **Text size and narrow screens:**
  - Text follows the system font size.
  - Button labels wrap instead of being cut off.
  - Every row containing text lets the text shrink and wrap, and nothing has a fixed width.
  - Card titles and summaries are limited to 3 lines. The full title is in the card's screen-reader label (the summary is left out to keep it short), and Details shows everything.
- **Wide screens:** `Screen` centres content at no more than 800 dp (`MaxContentWidth`), so lists stay one readable column on tablets. The app is portrait-only.

**Not yet checked on a device:**

- how the layouts look at the smallest phone width and on a tablet;
- TalkBack and VoiceOver reading order and speech, including the tab bar and the Details back button, whose labels come from the platform;
- how the tab bar copes with very large font sizes.

### Local persistence

| Data | Storage | Why | Status |
|---|---|---|---|
| Access/refresh tokens, minimal profile | `expo-secure-store` | Encrypted Keychain/Keystore, as the assignment requires | Storage service implemented (T11); used by login from T13 |
| Favourites (per user) | AsyncStorage (`orbitly.favourites.v1.<userId>`) | Non-sensitive; must survive restarts and work offline | Implemented (T27): full item snapshots, validated on load, kept on logout |
| Last successful feed (news, APOD) | AsyncStorage (`orbitly.feedCache.v1.news`, `orbitly.feedCache.v1.apod`) | Offline browsing | Implemented: saved on success only (T32), loaded at launch and shown on Home (T33) |
| Images | `expo-image` disk cache (`cachePolicy="memory-disk"` on discovery images) | Previously viewed images available offline | Implemented: cards, APOD highlight and Details (T34), Profile avatar (T16). Pictures never loaded online show the placeholder |

**Feed cache (T32).** After the news list or the recent-APOD list loads successfully, a listener saves it to AsyncStorage as `{ version, source, savedAt, items }`, with full item snapshots. News and APOD are stored and updated separately. The cache is only ever replaced by a newer, successful, valid and non-empty list:

- A failed request, an empty list, or a list with any invalid item never writes or clears anything.
- A slow, older request that finishes after a newer one is ignored.
- Writes happen one at a time, and the in-memory copy in Redux is updated only after a write succeeds.

On load, the whole record is validated (version, source, timestamp and every item); anything else is treated as invalid.

**Showing saved lists on Home (T33).** When the app starts, both saved lists are read in the background. Nothing waits for this: sign-in restoration, the splash screen and navigation carry on as before. Each Home section (APOD and news) then picks what to show on its own, through `useDiscoveryFeed(source)`:

| Live request | Saved list | Section shows |
|---|---|---|
| Returned items | any | Live items |
| Loading, failed, or returned an empty list | Present | Saved items + "Saved news · Last updated 13 Dec 2026, 09:15" |
| Failed / empty | None (after it was read) | The existing error (Retry) / empty state |
| Any | Still being read | The loading state (never an early error) |

A late read never replaces a newer list saved during the same session, and a failed read never clears anything. Retry and pull-to-refresh refetch only their own section.

**Offline Details (T34).** Details looks for the item on the device first, in this order:

1. lists already loaded in this session (RTK Query's memory cache);
2. the saved news/APOD lists;
3. the signed-in user's favourites, which store complete items.

Only if none has it does Details request the item. While offline it doesn't try. It waits if the saved lists or favourites are still loading, and otherwise shows "Not available offline" straight away, instead of a network error after a timeout. Once the connection is back, it loads the item automatically.

> **Two different caches.** On Android, React Native's HTTP client also keeps a short-lived HTTP cache (Spaceflight News responses may be reused for up to 10 minutes, APOD for 1 minute). A section served from that cache looks live and has no "Last updated" label. Only Orbitly's own saved lists show the label.

**Favourites persistence (T27).** Each user's favourites are saved under their own key as full item snapshots (so they can be shown offline), newest first.
- They load automatically after sign-in or when the app restores a saved session, and they stay on the device after logout.
- Saved data is validated when it loads; corrupt entries are ignored.
- If storage can't be read, favourites still work for that session but aren't written, so an intact saved list is never overwritten.
- Writes for the same user are applied in order, so a slow older save can never replace a newer one.

The session is stored as one validated JSON entry (`orbitly.session`). Corrupt data is deleted. A storage failure is reported as an error instead of being treated as "signed out", so a temporary Keychain or Keystore problem doesn't log the user out. The `expo-secure-store` config plugin in `app.json` excludes this data from Android Auto Backup, because restored entries could not be decrypted.

## Getting started

### Prerequisites

- Node.js LTS (developed with Node 22.19.0, npm 10.9.3)
- An Android emulator, iOS simulator (macOS), or a physical device with **Expo Go**

### Install

```bash
git clone <this-repo-url>
cd ORBITLY
npm install
```

### Environment configuration

**No environment variables or API keys are needed.** All API base URLs live in one module, `src/services/config.ts`. DummyJSON, the Spaceflight News API and NASA's APOD Basic API are all public.

Earlier versions read an optional NASA key from `EXPO_PUBLIC_NASA_API_KEY`. The APOD Basic API that replaced NASA's retired APOD endpoint needs no key, so that variable and `.env.example` were removed in T22. If you still have a `.env.local` from before, you can delete it.

> If a variable is added in future: Expo inlines `EXPO_PUBLIC_*` values into the app's JavaScript bundle, so they are **not secret**. Real secrets belong on a backend.

### Run

These are the scripts currently in `package.json`:

```bash
npm start          # expo start (dev server, then scan the QR code with Expo Go)
npm run android    # expo start --android
npm run ios        # expo start --ios
npm run web        # expo start --web (web is not a target platform)
npm run lint       # expo lint (ESLint flat config, eslint-config-expo)
npm run typecheck  # tsc --noEmit
npm test           # jest (jest-expo preset), runs once
```

### Demo account

DummyJSON test user: **`emilys` / `emilyspass`**.

## Testing

### Tools

- **Jest 30** with the **`jest-expo`** preset. Tests run as iOS by default and switch to Android where behaviour differs.
- **React Native Testing Library 14** (with its `test-renderer` peer) for components. Elements are queried by role and accessible name, the way a screen reader finds them.
- **`expo-router/testing-library`** (`renderRouter`) for integration tests that render the real routes, root layout, Redux store and listeners.
- Native modules are replaced by their official Jest mocks (AsyncStorage, NetInfo) or a small shared mock (`src/test-utils/secure-store-mock.ts` for SecureStore).
- **Reanimated (T42)** runs its real JS implementation, set up as its testing guide describes. `test/jest-resolver.js` puts Reanimated's resolver in front of the preset's, and `test/jest-setup-after-env.ts` calls `setUpTests()`. Animation tests advance Jest's fake timers and read the actual animated scale (`src/test-utils/animated-style.ts`). This checks timing and end states, not how the animation looks on a phone.
- The network is always stubbed (`jest.spyOn(globalThis, 'fetch')`) with fixtures copied from real API responses (`src/features/discovery/__fixtures__/`). No test calls a live API.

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

- `coverage/` is gitignored.
- Coverage is collected from every file under `src/` except tests, fixtures and test helpers (`collectCoverageFrom` in `package.json`), so a file that no test imports still shows up, as 0%.
- There is deliberately no coverage threshold.

> **First run after installing dependencies or changing the Jest config:** Jest has to transform every file again (more so with `--coverage`, which instruments them), so that run is slower.
> - Jest uses half the CPU cores (`maxWorkers: "50%"`), because each worker is a full React Native test environment, and the default (one worker per core) ran out of memory on an 8 GB PC. Since this change, a cold `--coverage` run passed with no timeouts, and warm runs take about 20 s.
> - On a cold run Jest may print "A worker process has failed to exit gracefully". It is harmless: the tests passed, and no handle is left open.
> - If a heavy suite ever times out on a first run, run the command again; warm runs must pass.

### Results (T37, 2026-12-15)

`npm test -- --coverage`: **72 suites, 1184 tests, all passing.** Coverage of `src/`:

| Statements | Branches | Functions | Lines |
|---|---|---|---|
| 98.52% | 97.02% | 97.83% | 98.70% |

High coverage doesn't prove every behaviour is right. The suites below were written against behaviours (including failures and races), not lines. What remains uncovered:

- Defensive branches the app can't reach, for example:
  - the compile-time exhaustiveness fallback in `app-error.ts`;
  - a double-submit guard behind an already disabled button;
  - Details' "no history" fallback, which the stack anchor makes unreachable.
- The `use-color-scheme` hooks, which are intentionally unused (kept for the dark-mode bonus).

### Suites by area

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
- `src/features/favourites/components/__tests__/favourite-button-animation-test.tsx`: the heart animation (T42).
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
- `src/features/discovery/components/__tests__/discovery-card-press-test.tsx`: the card press animation (T42).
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

### What still needs a device

Jest can't reproduce real connectivity changes, the keyboard, scrolling, safe-area insets, native image caching, screen-reader speech, or how animations look and feel. Check those by hand with the [Offline verification checklist](#offline-verification-checklist) and in Expo Go.

One optional end-to-end flow covers the main journey on a real emulator; see the next section.

### End-to-end flow (Maestro, optional)

[Maestro](https://docs.maestro.dev/) drives the real app on an Android emulator or device by tapping and reading the screen, the way a user would. Orbitly has **one** optional flow, `.maestro/login-and-favourite.yaml`. It is evidence for the main journey, not a full automated test of the app: the Jest suites above remain the main safety net.

**What the flow verifies:**

1. **Fresh start.** It opens Orbitly in Expo Go. If a saved session goes straight to Home, it logs out first, so the login screen is always used.
2. **Login.** It signs in with the DummyJSON demo account (`emilys` / `emilyspass`, also shown on the Login screen) and checks that the tabs replace the Login screen.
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
- **Emulator:** an Android emulator (Android Studio → Device Manager) or a USB-debugging device, visible in `adb devices`. Keep the on-screen keyboard enabled; the flow closes it with the Back key after typing.
- **Network:** internet access for DummyJSON (login) and the Spaceflight News API (the feed).

**Run it:**

```bash
npx expo start          # in one terminal; press "a" to install/open Expo Go on the emulator once
maestro test .maestro/login-and-favourite.yaml
```

- **App URL.** The flow opens `exp://127.0.0.1:8081`. Expo CLI forwards that port to the emulator when you press `a`.
- **Physical device, or a different port.** Pass the URL Expo prints, e.g. `maestro test -e EXPO_URL=exp://192.168.1.20:8081 .maestro/login-and-favourite.yaml`.
- **Other credentials.** Override them with `-e USERNAME=… -e PASSWORD=…`.

**A successful run** ends with every step green and `[Passed] login-and-favourite`. The article it opened then appears first on the Favourites tab.

**Common reasons for a failure that isn't an app bug:**

- **DummyJSON unreachable.** The login error banner stays on screen, and the wait for the tabs times out.
- **Spaceflight News unreachable** with no saved list yet. Home shows the error state instead of cards, and the wait for a card times out. After one successful load the saved list is used instead.
- **Metro not running, or the wrong URL.** Expo Go shows a connection error. Check `npx expo start` and `EXPO_URL`.
- **First bundle too slow.** The flow allows 2 minutes for the first JavaScript bundle. Run it again once the bundle is cached.
- **Expo Go prompts.** Expo Go may show its own prompts on first use (the developer-menu introduction is dismissed automatically). Dismiss any other prompt once by hand and run the flow again.

**Typed routes:** Expo generates the route types (`.expo/types/router.d.ts`, gitignored) when the dev server starts. Run `npx expo start` once after cloning or after changing routes, so that `npm run typecheck` checks routes strictly.

CSS imports are mapped to an empty stub (`test/style-mock.js`) so components that import the theme can be tested.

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
| 21 | Yes | Signed in | *(Optional, bonus T42)* Press and hold a Home card, then release. On Details, tap the heart to add, then again to remove; then tap it quickly several times. If possible, turn on the phone's "Remove animations" / "Reduce motion" setting, **restart Orbitly**, and repeat. | The card shrinks a little while held and eases back; releasing opens Details. The heart briefly grows when added and shrinks when removed, then returns to normal size; after fast taps it ends at normal size, filled only if saved. With reduced motion, nothing moves, but the filled circle and labels still change. |

**Not covered here:** tablets and emulators (not used by choice), and the optional Maestro flow, which needs an emulator (see "End-to-end flow (Maestro, optional)").

## Screenshots

*Screenshots will be added once the screens are implemented (task T43).*

| Login | Home | Details | Favourites | Offline |
|---|---|---|---|---|
| _coming soon_ | _coming soon_ | _coming soon_ | _coming soon_ | _coming soon_ |

## Key decisions

1. **Expo Router instead of adding React Navigation directly.** The project already uses Expo Router, which is built on React Navigation and provides typed routes, file-based stacks and tabs, and `Stack.Protected` auth guards. Adding a second navigation setup would duplicate it.
2. **RTK Query for server data, slices for client data.** RTK Query provides caching, loading and error states and refetch-on-reconnect. Favourites, session and connectivity stay in small, testable slices.
3. **Custom write-on-success feed cache instead of `redux-persist`.** This makes it explicit that only valid, successful responses update the offline cache, which is what the offline requirement asks for.
4. **Split storage by sensitivity.** Tokens go in SecureStore (Keychain/Keystore). Non-sensitive favourites and the feed cache go in AsyncStorage.
5. **News-first Home with an independent APOD section.** The Spaceflight News API was reliable during development checks, while NASA APOD returned errors. Keeping them independent means one API outage doesn't break the Home screen.
6. **Dark-first design (approved).** A space app reads best on a deep-space background, so dark is the default and the only active theme. The palette is fixed in code, so it is dark even in Expo Go, where `userInterfaceStyle` isn't applied. A matching light palette exists for an optional theme toggle later.
7. **Honest simulated registration (approved).** DummyJSON can't create real accounts, so after registering, Orbitly returns to Login with the username filled in and an informational notice explaining the limitation. It doesn't pretend the account exists or sign the user in automatically. A future Orbitly backend would replace this with real accounts.
8. **One normalised `DiscoveryItem` model.** Screens don't depend on API-specific formats, so a future Orbitly backend can replace the public APIs without rewriting the UI.
9. **NASA's APOD Basic API instead of the retired APOD API (approved).** `api.nasa.gov/planetary/apod` went offline on 1 December 2026. Its replacement (`science.nasa.gov/wp-json/wp/v2/apod-basic`) needs no API key, so Orbitly has no NASA key configuration at all. Requests use NASA's legacy `YYMMDD` date codes, and at most 25 entries per request.
10. **Automatic refresh on reconnection through our own listener (T35).** When the connectivity state changes from offline to online, a store listener refreshes the news and the APOD once each. It reuses the app's single NetInfo subscription. RTK Query's built-in `refetchOnReconnect` was not used: it refreshes whenever it is told the app is online (including at launch), and only for queries a screen currently subscribes to.

*(Decisions are tracked in `CLAUDE.md` §10 and may be refined during development.)*

## Future Node.js backend

This assignment does **not** include a custom backend. Later, a Node.js/Express backend (PostgreSQL or MongoDB) could add:

- Server-side authentication and real user accounts (replacing the simulated registration)
- API aggregation and caching of NASA and news data (hiding API keys server-side)
- Favourites synced across devices

API base URLs and endpoint definitions are kept in dedicated modules so the app can switch to that backend later without changing the screens.

## Academic information

- **Module:** IN3210 – Mobile Applications Development
- **Assignment:** Assignment 2 – Build Your Own Discovery App
- **Domain:** Space & Science (index last digit 7)
- **Mandatory twist:** Offline-first (index second-last digit 0)
- **AI assistance:** see [`AI_USAGE.md`](./AI_USAGE.md)

## License

See [`LICENSE`](./LICENSE).
