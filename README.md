# 🪐 Orbitly – Space & Science Explorer

> **Explore Beyond the Ordinary.**

Orbitly is a cross-platform mobile app (Android & iOS) built with **Expo** and **React Native** for exploring astronomy pictures, spaceflight news and scientific discoveries. You can save the discoveries you like and keep browsing them **offline**.

> **Project status:** 🚧 *Early development.* The project foundation is in place (Expo SDK 58, ESLint, Jest, and a minimal Orbitly home screen). App features have not been built yet. Each feature below is marked **Planned** or **Implemented**, and this README is updated as tasks in [`IMPLEMENTATION_PLAN.md`](./IMPLEMENTATION_PLAN.md) are completed.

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
9. [Screenshots](#screenshots)
10. [Key decisions](#key-decisions)
11. [Future backend](#future-nodejs-backend)
12. [Academic information](#academic-information)

---

## Overview

Space news and astronomy imagery are spread across many sources and usually need a constant connection to read. Orbitly brings astronomy pictures and spaceflight news into one place, lets users keep the discoveries they care about, and keeps that content available when the connection drops (in flight, on poor mobile data, or in remote areas).

## Features

| Feature | Status |
|---|---|
| Navigation: separate auth flow, bottom tabs (Home, Favourites, Profile), Home → Details stack with typed route params | Implemented (screens are placeholders) |
| Login/registration form validation rules (pure, tested; forms not built yet) | Implemented |
| DummyJSON auth API layer: login, simulated registration, current user (RTK Query; tokens kept out of Redux) | Implemented (not yet used by a screen) |
| Login screen: validation, DummyJSON sign-in, session saved to SecureStore before entering the app, friendly errors, demo-account hint | Implemented |
| Registration screen: validation, simulated DummyJSON registration, return to Login with the username pre-filled and an honest notice | Implemented |
| Secure session storage service (Keychain / Keystore via `expo-secure-store`; not yet used by login) | Implemented |
| Session restore on launch (offline, splash kept until checked, retry on storage errors) | Implemented |
| Logout: deletes the saved session from SecureStore first, then signs out and clears the API cache; stays signed in with a retry if deletion fails | Implemented |
| Spaceflight News API layer: latest articles and single article by ID (RTK Query; validated, normalised to `DiscoveryItem`, typed errors) | Implemented (not yet used by a screen) |
| NASA APOD API layer (APOD Basic API, no key): recent pictures and one picture by date (RTK Query; validated, normalised, typed errors) | Implemented (not yet used by a screen) |
| Discovery card: image with placeholder, News/APOD badge, title, date, summary, favourite heart, one accessible button (not yet used by a screen) | Implemented |
| Home: Spaceflight News feed (cards, loading, error with Retry, empty state, pull-to-refresh; tapping a card opens its details route by ID) | Implemented |
| Home: "Hello, <first name>" greeting and a featured NASA Astronomy Picture of the Day (own loading, error with Retry, and empty state; independent of the news feed; tapping it opens its details route by ID) | Implemented |
| Loading, error (with retry) and empty states | Implemented on Home (news feed) |
| Details screen (loaded by ID only; from the cache when possible, otherwise fetched): full content, image or placeholder, video still frame, "Read full article" / "Open on NASA" in the in-app browser (HTTPS links only), loading / retryable error / not-found states | Implemented |
| Favourites data layer: per-user Redux state with full item snapshots, saved to AsyncStorage, restored after sign-in or app restart, kept on logout | Implemented (no UI yet) |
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
| Reusable accessible controls: `Button`, `IconButton`, `TextField` (not yet used by a screen) | Implemented |
| Reusable layout components: `Screen` (safe area, tablet max width), `Card`, `LoadingState`/`ErrorState`/`EmptyState` (not yet used by a screen) | Implemented |
| Bonus: Reanimated interaction (or dark-mode toggle) | Planned (optional) |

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
| Images | `expo-image` | Installed |
| Animation | `react-native-reanimated` 4 | Installed |
| State / data fetching | Redux Toolkit 2 + RTK Query, React Redux 9 | Store, auth endpoints, shared 15 s request timeout and `AppError` mapping implemented; discovery endpoints planned |
| Secure storage | `expo-secure-store` | Implemented (session storage service) |
| Local storage | `@react-native-async-storage/async-storage` 2.2.0 | Implemented (favourites) |
| Connectivity | `@react-native-community/netinfo` 12.0.1 (included in Expo Go) | Implemented (online/offline/unknown state in Redux; offline banner) |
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

Planned layers:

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

Current:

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
                  favourites-storage.ts (key + validation of stored data)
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
assets/           app icon, splash and Android adaptive-icon images (Expo defaults until T41)
```

Planned:

```
src/
  app/                       # routes only
    _layout.tsx              # Provider, session restore, auth guard (Stack.Protected)
    (auth)/login.tsx, register.tsx
    (app)/(tabs)/index.tsx (Home), favourites.tsx, profile.tsx
    (app)/discovery/[id].tsx # Details
  features/
    auth/  discovery/  favourites/  offline/  profile/
  components/ui/             # Button, TextField, Card, state views, Icon
  constants/theme.ts         # design tokens
  services/                  # config, API base query, storage wrappers
  store/                     # Redux store and typed hooks
  utils/
```

### Navigation (implemented in T09; screens are placeholders until their feature tasks)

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

**Planned:**

- The user's name is also shown on Home (T25).

### State management

**Implemented foundation (T08):**

- `src/store/index.ts` creates the Redux store with a `setupStore()` factory, so tests get a fresh store. `RootState` and `AppDispatch` are derived from it, and `useAppSelector`/`useAppDispatch` in `src/store/hooks.ts` are pre-typed.
- The store is provided to the whole app in `src/app/_layout.tsx`.
- `src/services/api/base-api.ts` is the single RTK Query API. Features add their endpoints to it with `injectEndpoints`.
- **Auth endpoints (`src/features/auth/api/auth-api.ts`):** `login`, `registerUser` and `getCurrentUser` are RTK Query **mutations**. RTK Query keeps a query's arguments in Redux state, and these endpoints take passwords or tokens. Each one validates the DummyJSON response and returns only the user's profile. Tokens from the login response stay inside the request handler (they go to SecureStore from T13), and server error bodies are replaced with safe messages.
- **Spaceflight News endpoints (`src/features/discovery/api/news-api.ts`):** `getNewsArticles({ limit })` and `getNewsArticle(id)` are RTK Query **queries** that return `DiscoveryItem`s, never raw API objects. A response that doesn't match the API contract is reported as an error ("unexpected response"), not as an empty list. Malformed articles are skipped. Every result is tagged (`NewsArticle`: `LIST` plus one tag per article), so the feed and an article can be refetched by invalidating their tags.
- The base query has no fixed base URL. Orbitly calls three different hosts (DummyJSON, Spaceflight News, NASA), so each endpoint uses a full URL from one config module. Pointing a feature at a future Orbitly backend only means changing those URLs.

**Design (feature slices and endpoints are added in later tasks):** **Redux Toolkit** with **RTK Query**:

- **RTK Query** handles API requests, caching, loading and error state, de-duplication, and refetching (including on reconnect), with much less boilerplate than hand-written thunks.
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
- **Icons:** all icons are rendered by one component, `src/components/ui/icon.tsx` (`<Icon name="star" color="accent" />`). Feather glyph names are type-checked and colours come from the palette. Using `@react-native-vector-icons/feather` (Expo's recommended replacement for the deprecated `@expo/vector-icons`) through a single component means the icon package can be swapped in one place.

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

**Set up:** Jest 30 with the `jest-expo` preset, React Native Testing Library 14 (with `test-renderer`). Test files are named `*-test.ts(x)` and live in `__tests__/` folders next to the code they test.

```bash
npm test                      # run all tests once
npx jest --watch              # watch mode while developing
npx jest src/utils            # run tests in one folder
```

**Current suites:**

- `src/utils/__tests__/format-date-test.ts`: date formatting for API dates and timestamps (valid dates, leap days, impossible dates, time-zone-safe calendar dates, invalid input)
- `src/components/__tests__/themed-components-test.tsx`: the theme palettes and the `ThemedText`/`ThemedView` components
- `src/components/ui/__tests__/icon-test.tsx`: the `Icon` component (glyph, default and custom size/colour, accessibility), plus a compile-time check that rejects invalid icon names
- `src/components/ui/__tests__/button-test.tsx`, `icon-button-test.tsx`, `text-field-test.tsx`: press handling, disabled/loading states, 48 dp touch targets, variant colours, focus/error outlines, password visibility toggle and screen-reader labels
- `src/components/ui/__tests__/screen-test.tsx`, `card-test.tsx`, `state-views-test.tsx`: safe-area edges, tablet max width and centring, scrollable layout, card surface styling, loading/error/empty states, Retry and empty-state actions
- `src/store/__tests__/store-test.ts`, `hooks-test.tsx`: store initialisation, isolated stores, RTK Query middleware and caching (with a stubbed `fetch`), error handling, and typed hooks inside the Redux `Provider`
- `src/features/auth/__tests__/auth-slice-test.ts`: auth status and user profile reducers and selectors
- `src/features/auth/components/__tests__/login-form-test.tsx`: Login form. Covers inline validation (empty submit), exact credentials sent, the session saved before sign-in, the loading state, friendly errors (wrong password, network, SecureStore failure), the password cleared after each attempt, and no logging
- `src/__tests__/login-flow-test.tsx`: end-to-end sign-in through the real routes, ending on the Home tabs
- `src/features/discovery/__tests__/normalizers-test.ts`, `discovery-id-test.ts`: normalising real Spaceflight News and NASA APOD responses (current HTML format and legacy format) into one `DiscoveryItem` model. Covers missing images becoming `null`, items without a title being dropped, APOD videos never using a video or page URL as the image, safe fallbacks, malformed data never crashing, and discovery ID round-trips and rejection
- `src/features/discovery/api/__tests__/news-api-test.ts`: Spaceflight News endpoints with a stubbed `fetch`. Covers request URLs and limit clamping, normalisation of real responses, malformed articles skipped, a genuinely empty page vs. an invalid one, mismatched or malformed article IDs, HTTP / network / timeout errors mapped to app errors without keeping response bodies, cache tags and refetching, and use of the shared `baseApi`
- `src/features/discovery/components/__tests__/discovery-card-test.tsx`: the discovery card with real news and APOD items. Covers the title, summary, date and publisher, the News/APOD/video badges, the image placeholder (no image, a failed load, reused cards), the favourite heart, the press callback, a single accessible button with a descriptive label, the 48 dp touch target, and missing optional fields
- `src/features/discovery/api/__tests__/apod-api-test.ts`: NASA APOD Basic endpoints with a stubbed `fetch`. Covers `YYYY-MM-DD` ↔ `YYMMDD` date codes, the UTC date range and the 25-entry cap, real image and video entries (a video's page URL is never used as an image), sorting and limiting, malformed or out-of-range entries, a genuinely empty list vs. an invalid one, the requested date matching the response, invalid dates rejected without a request, HTTP / non-JSON / network / timeout errors, cache tags and refetching, and an APOD outage not affecting the news endpoints
- `src/services/api/__tests__/app-error-test.ts`, `base-api-test.ts`: error mapping (network, timeout, parsing, HTTP 401/403/404/429/4xx/5xx, serialized and unexpected errors, never exposing bodies or stack traces), the shared timeout including React Native's abort behaviour, and requests to all three API hosts
- `src/services/__tests__/config-test.ts`: central API URLs (HTTPS, no trailing slash, the APOD Basic API, no API keys)
- `src/features/auth/__tests__/session-validation-test.ts`, `src/__tests__/session-validation-flow-test.tsx`: online session check (valid token, refresh after 401, logout after a rejected refresh token, offline / timeout / 5xx / save failures keeping the session, logout and login races, no requests without a session or after a normal login) and the `refreshSession` endpoint. `session-storage-test.ts` covers write ordering and `replaceSession`
- `src/features/auth/__tests__/session-restore-test.ts`, `src/__tests__/session-restore-flow-test.tsx`: session restoration on launch. Covers a saved session leading to the tabs (offline, no tokens in Redux), no session leading to Login, no screen flashing while restoring, the splash hidden exactly once, storage failures leading to a retry screen (not Login) followed by a successful retry, and the safety timeout
- `src/features/auth/components/__tests__/register-form-test.tsx`, `src/__tests__/registration-flow-test.tsx`, `src/features/auth/__tests__/registration-notice-test.ts`: registration validation, the exact request, the simulated-registration notice and pre-filled username on Login, no passwords in navigation state, no sign-in or session, friendly API errors, and no stale or forged notices
- `src/features/auth/__tests__/logout-test.ts`, `src/features/profile/components/__tests__/profile-details-test.tsx`, `src/__tests__/logout-flow-test.tsx`: Profile details and avatar fallback (empty, invalid or failed image), logout order (session deleted before sign-out), API cache reset, Login after logout and on the next launch, storage failures keeping the user signed in with a retry, and a single deletion for repeated taps
- `src/store/__tests__/devtools-test.ts`: the DevTools sanitizer redacts passwords and tokens from real login actions
- `src/features/auth/api/__tests__/auth-api-test.ts`: DummyJSON login, registration and current-user endpoints with a stubbed `fetch`. Covers request URLs, bodies and headers, conversion to a safe profile, Redux state containing no tokens or passwords, invalid responses, and safe error messages
- `src/features/auth/__tests__/session-storage-test.ts`: secure session storage. Covers the save/load round trip, corrupt or invalid data being deleted, missing or invalid tokens and user fields, no password stored, native storage failures reported rather than treated as "signed out", and no logging
- `src/features/auth/__tests__/validation-test.ts`: Login and Registration form validation. Covers required fields, whitespace-only input, username length 3–30, email format, password minimum (registration only), confirmation match, no password trimming, and no input mutation
- `src/features/discovery/components/__tests__/news-feed-test.tsx`: the Home news feed with the real store and a stubbed `fetch`. Covers loading, cards, a friendly error with no raw body, Retry (including still offline), the empty state, and pull-to-refresh keeping the cards (including a failed refresh)
- `src/features/discovery/components/__tests__/apod-highlight-test.tsx`, `src/features/profile/components/__tests__/greeting-test.tsx`: the featured APOD (image, video still frame, placeholder, date, credit, compact loading / error with Retry / empty states, press with the `apod-<date>` ID) and the first-name greeting (no "undefined" when the name is missing)
- `src/features/discovery/hooks/__tests__/use-discovery-item-test.tsx`, `src/features/discovery/components/__tests__/discovery-details-test.tsx`, `src/services/__tests__/browser-test.ts`, `src/__tests__/details-flow-test.tsx`: the Details screen. Covers ID validation with no request for invalid IDs, cache reuse vs. fetching, 404 → not found vs. offline → retryable error, mismatched responses, no stale item when the ID changes, full news and APOD content, video handling, and the in-app browser (HTTPS only, failures reported without crashing)
- `src/services/storage/__tests__/local-storage-test.ts`, `src/features/favourites/__tests__/favourites-slice-test.ts`, `favourites-persistence-test.ts`: favourites. Covers adding, removing and toggling full snapshots, no duplicates, newest-first order, per-user storage keys, restore after sign-in and session restore, keeping favourites on logout (including the real logout), corrupt or unreadable storage, and race conditions (slow reads after a user switch, slow or overlapping writes)
- `src/features/favourites/components/__tests__/favourite-button-test.tsx`, `src/__tests__/favourites-flow-test.tsx`: the favourite heart. Covers saved and unsaved looks and labels, the selected state, 48 dp, disabled until favourites load, saving and removing full snapshots, cards and Details staying in sync, the card heart never opening Details, and per-user favourites across logout and login
- `src/features/favourites/components/__tests__/favourites-list-test.tsx`, `src/__tests__/favourites-tab-flow-test.tsx`: the Favourites tab. Covers news and APOD items newest saved first, removal from the list, the empty state and Explore to Home, loading before favourites are read, a storage read error, per-user lists, opening Details, and that no network request is made
- `src/__tests__/offline-refresh-failure-flow-test.tsx`, `src/features/offline/components/__tests__/refresh-failed-notice-test.tsx`: refresh failures (T36) on the real routes, store, listeners and storage. Starting from saved lists, saved favourites and an offline session, then reconnecting, it covers:
  - news failing while APOD succeeds, the reverse, both failing, and invalid responses: the saved content stays, each section gets its own notice, and the saved lists and favourites are unchanged byte for byte;
  - empty responses: no notice, nothing overwritten;
  - Retry and pull-to-refresh clearing the notice;
  - no notice offline, while connectivity is unknown or while a refresh is running;
  - the full error state when nothing is saved;
  - the app staying usable (Details, the Favourites tab and favourite-only items)
- `src/__tests__/home-feed-flow-test.tsx`: the real Home route. Covers greeting → APOD → news order, news and APOD navigation by ID only, and **independence**: either source failing leaves the other visible, and APOD Retry, news Retry and pull-to-refresh each refetch only their own request
- `src/__tests__/navigation-test.tsx`: renders the real routes with Expo Router's `renderRouter`. Covers the signed-out flow (Login/Register, deep links redirected to Login), the signed-in flow (tabs, tab switching, Details with its ID) and returning to Login on sign-out

Test files live in `__tests__/` folders. jest-expo only picks up `*-test.ts(x)` files there.

**Typed routes:** Expo generates the route types (`.expo/types/router.d.ts`, gitignored) when the dev server starts. Run `npx expo start` once after cloning or after changing routes, so that `npm run typecheck` checks routes strictly.

CSS imports are mapped to an empty stub (`test/style-mock.js`) so components that import the theme can be tested.

**Planned suites:**

- Auth form validation
- API response normalisation (news and APOD → `DiscoveryItem`)
- Favourites reducer and persistence
- Feed cache: written only on a successful, valid response, and never overwritten when a request fails
- Offline banner and key UI components

An optional Maestro E2E flow is planned in T38.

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
