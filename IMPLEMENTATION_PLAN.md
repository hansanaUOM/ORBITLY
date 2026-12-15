# Orbitly — Implementation Plan

> Living plan for **Orbitly – Space & Science Explorer** (IN3210 Assignment 2).
> Claude must read `CLAUDE.md` and this file before starting any task, and update this file after finishing one.

---

## How to use this plan (permanent instructions)

**Before a task**
1. Read `CLAUDE.md` then this file.
2. Locate the task by ID. Confirm every prerequisite is **COMPLETED**. If not, stop and report.
3. Set the task's status to **IN PROGRESS**.
4. Implement only the scope listed. Anything discovered outside scope → note it under "Notes / follow-ups", do not do it.

**After completing a task**
1. Update the task's **Status** (COMPLETED / BLOCKED / IN PROGRESS if partial).
2. Fill in the task's **Outcome** block: what was implemented, files changed, dependencies added.
3. Record the **actual** results of tests/checks (command + pass/fail + counts). Never record unexecuted checks as passing.
4. Record anything that remains incomplete.
5. Explain how the user can manually verify the result (or why manual verification isn't applicable).
6. Identify the next task and state whether its prerequisites are satisfied.
7. Provide the technical context ChatGPT needs to prepare the next Claude prompt.
8. Suggest a Git commit message (Claude never commits — see `CLAUDE.md` §8).
9. **Do not begin the next task automatically.** The user reviews and decides when to proceed.

Keep this plan current: if a task turns out to be too big, split it (e.g. `T24a`, `T24b`) and record why. If a decision changes, update `CLAUDE.md` §10 and README "Key decisions".

**Statuses:** `NOT STARTED` · `IN PROGRESS` · `COMPLETED` · `BLOCKED`

**Standard checks** (referred to as "standard checks" below):
- `npm run typecheck` — must exit 0
- `npm run lint` — 0 errors
- `npm test` — all pass (runs once, no watch mode)

---

## Progress overview

| Phase | Tasks | Status |
|---|---|---|
| 0 – Preparation | T00 | COMPLETED |
| 1 – Foundation | T01–T09 | COMPLETED |
| 2 – Authentication | T10–T17 | COMPLETED (automated checks; device verification of T15–T17 pending) |
| 3 – API layer | T18–T22 | NOT STARTED |
| 4 – Main application | T23–T29 | NOT STARTED |
| 5 – Offline-first (mandatory) | T30–T36 | NOT STARTED |
| 6 – Testing & quality | T37–T40 | NOT STARTED |
| 7 – Finalisation | T41–T46 | IN PROGRESS (T41–T45 completed; T46 not started) |

**Requirement → task traceability**

| Requirement | Tasks |
|---|---|
| Registration/login + validation (DummyJSON) | T10, T12, T13, T14 |
| Secure token storage (Keychain/Keystore) | T11, T15 |
| User name in header/profile | T16, T25 |
| Logout clears session | T16 |
| Auth flow / tabs / Home→Details stack / typed params | T09, T26 |
| Home cards + loading/error/empty/retry | T07, T23, T24, T25 |
| Details by ID + favourite toggle | T26, T28 |
| Redux Toolkit + RTK Query (+ README reasoning) | T08, T19, T21, T22, T43 |
| Favourites (add/remove, tab, persist, offline) | T27, T28, T29, T34 |
| Design system, Feather icons, responsive, ≥44pt/48dp | T04, T05, T06, T07, T39 |
| TypeScript, feature folders, ESLint, ≥3 tests | T01, T02, T37, T40 |
| Offline: banner, cache last list, offline view, auto-refresh, safe failure | T30–T36 |
| README / AI_USAGE / demo video | T43, T44, T46 (+ progressive updates) |
| Bonus | T42 |

---

# Phase 0 — Preparation

## T00 — Repository assessment, documentation and implementation plan
- **Status:** COMPLETED (2026-12-13)
- **Objective:** Inspect the Expo starter and create `CLAUDE.md`, `IMPLEMENTATION_PLAN.md`, `README.md`, `AI_USAGE.md`.
- **Outcome:**
  - Repo is a fresh `create-expo-app` (SDK 58) template: Expo Router with `NativeTabs` (Home/Explore demo screens), template theme in `src/constants/theme.ts`, themed components, `scripts/reset-project.js`. No ESLint config, no Jest, no Redux, no `.env`. `npx tsc --noEmit` passes on the template.
  - Assignment PDF / SRS PDF are **not** in the repository — requirements were taken from the task prompt.
  - Live API checks: DummyJSON login works; `/users/add` is simulated and new users cannot log in; Spaceflight News list + detail endpoints work; **NASA APOD returned HTTP 503** on repeated calls.
  - No application code changed. No dependencies installed. No Git operations performed.

---

# Phase 1 — Foundation

## T01 — ESLint configuration and typecheck script
- **Status:** COMPLETED (2026-12-13)
- **Objective:** Get `npm run lint` and a `typecheck` script working with 0 errors on the current code.
- **Why:** Assignment requires ESLint passing; AGENTS.md requires lint + typecheck before any task is declared done.
- **Prerequisites:** T00
- **Scope:**
  - Run `npx expo lint` (first run installs `eslint` + `eslint-config-expo` and generates flat `eslint.config.js` — verify current behaviour in Expo docs first).
  - Add `"typecheck": "tsc --noEmit"` to `package.json` scripts.
  - Add ignores for generated folders if needed (`.expo/`, `dist/`, `.github/modernize/`).
  - Fix any lint errors in existing template code (minimal changes).
- **Expected files:** `eslint.config.js` (new), `package.json`, `package-lock.json`.
- **Technical considerations:** Flat config is the default since SDK 53. Don't add Prettier unless the user asks.
- **Acceptance criteria:** `npm run lint` exits 0 with 0 errors; `npm run typecheck` exits 0.
- **Checks:** `npm run lint`, `npm run typecheck`.
- **Manual verification:** Run both commands; optionally add an unused variable to a file and see lint flag it, then remove it.
- **Expected outcome:** Working lint/typecheck commands used by every later task.
- **Outcome:**
  - Ran `npx expo lint` (first run). It installed `eslint@^9.0.0` (resolved 9.39.5) and `eslint-config-expo@~58.0.4` as devDependencies and generated a flat-config `eslint.config.js` that extends `eslint-config-expo/flat` with `ignores: ['dist/*']`. This is the SDK 58 recommended setup (https://docs.expo.dev/guides/using-eslint/).
  - Extended `ignores` to `['dist/*', '.expo/*', '.github/modernize/*']`. `expo lint` already skipped these, but a plain `npx eslint .` (and the editor ESLint extension) linted Expo-generated `.expo/types/router.d.ts` and the gitignored local tooling script `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs`, which produced 2 `no-unused-vars` warnings in code that isn't ours.
  - Added `"typecheck": "tsc --noEmit"` to `package.json`. All existing scripts were kept.
  - The starter template code needed **no lint fixes**: 0 errors and 0 warnings.
  - `tsconfig.json` is unchanged (`strict: true` kept).
  - **Files created:** `eslint.config.js`. **Files modified:** `package.json` (2 devDependencies + `typecheck` script), `package-lock.json` (257 added entries; lockfile comparison showed 0 existing packages changed version and 0 removed), `README.md` (lint/typecheck commands, tooling status), `IMPLEMENTATION_PLAN.md`.
  - **Checks (actual results):**
    - `npm run lint` → exit 0, no problems reported
    - `npx eslint .` → exit 0, 0 errors, 0 warnings (before the extra ignores: 22 files, 0 errors, 2 warnings, all in `.github/modernize/`)
    - `npm run typecheck` → exit 0
  - **Warnings / limitations:**
    - npm reports `eslint@9.39.5` as deprecated ("no longer supported"). `eslint@^9.0.0` is the range Expo's `expo lint` installs for SDK 58, so it was kept. Don't upgrade to ESLint 10 unless `eslint-config-expo` supports it.
    - `npm audit` reports 3 moderate vulnerabilities in `minimatch`, pulled in through `expo` → `@expo/fingerprint`. The only fix offered is `npm audit fix --force`, which would downgrade to `expo@52` (breaking), so it was not applied. This is a dev-tooling dependency of Expo itself; wait for an Expo patch release.
    - npm prints a "LF will be replaced by CRLF" Git notice for `package.json`/`package-lock.json`. This is a line-ending notice only.
  - **Manual verification:** run `npm run lint` and `npm run typecheck`; both should finish with no errors. Optionally add `const unused = 1;` inside a component in `src/`, run `npm run lint` to see a warning, then remove it.
  - **Next task:** T02 (Jest + RNTL). Its prerequisite (T01) is COMPLETED.

## T02 — Jest and React Native Testing Library setup
- **Status:** COMPLETED (2026-12-13)
- **Objective:** Configure Jest (`jest-expo` preset) + RNTL so later tasks can add tests.
- **Why:** ≥3 meaningful tests are mandatory; tests must be runnable from the start.
- **Prerequisites:** T01
- **Scope:**
  - `npx expo install jest-expo jest @types/jest @testing-library/react-native "--" --dev` (verify versions: SDK 58 jest-expo needs Jest 30; RNTL ≥14 for Expo Router testing).
  - `package.json`: `"test": "jest"` (non-watch by default so CI/Claude can run it) and `"jest": { "preset": "jest-expo" }`; add `transformIgnorePatterns` only if needed.
  - `tsconfig.json`: add `"types": ["jest"]` if the docs still require it.
  - Add one real test for an existing pure piece of code **or** a tiny `src/utils/` helper needed soon (e.g. `formatDate` for article dates) with its test.
- **Expected files:** `package.json`, `tsconfig.json`, `src/utils/format-date.ts`, `src/utils/__tests__/format-date-test.ts`.
- **Technical considerations:** Do not use `react-test-renderer` (deprecated with React 19). Make sure ESLint recognises Jest globals in test files.
- **Acceptance criteria:** `npm test` runs and passes; lint and typecheck still pass.
- **Checks:** standard checks.
- **Manual verification:** Run `npm test` and see the suite pass.
- **Expected outcome:** Test infrastructure ready.
- **Outcome:**
  - **Docs checked:** https://docs.expo.dev/develop/unit-testing/, https://docs.expo.dev/versions/v58.0.0/ (no testing entry), RNTL quick-start and v14 migration guide (oss.callstack.com/react-native-testing-library).
    - Confirmed: `jest-expo` 58 requires Jest 30, and Expo Router testing needs RNTL ≥ 14.
    - **Differences from the original plan:**
      - RNTL v14 has a required peer dependency `test-renderer@^1` (the replacement for the deprecated `react-test-renderer`). Expo's page doesn't mention it, so it was installed per RNTL's docs.
      - In RNTL v14, `render`, `fireEvent`, `act` and `renderHook` are **async** (use `await`).
      - Matchers such as `toBeOnTheScreen` are available automatically. No setup file is needed.
  - **Dependencies (all devDependencies):**
    - `jest` ~30.5.2 → 30.5.2
    - `jest-expo` ~58.0.16 → 58.0.16
    - `@types/jest` 30.0.0 (exact, as chosen by `expo install`)
    - `@testing-library/react-native` ^14.1.1 → 14.1.1
    - `test-renderer` ^1.3.3 → 1.3.3
    - `@react-native/jest-preset` 0.88.2 is a required peer of `jest-expo`; npm installed it automatically (lockfile only), and it matches `react-native` 0.88.2.
    - `react-test-renderer` is **not** installed.
  - **Install note:** `npx expo install … -- --dev` run from Git Bash did not forward `--dev`, so the packages first landed in `dependencies`. They were moved to `devDependencies` with `npm install --save-dev` using the same version ranges, and `@types/jest` was re-pinned exactly with `--save-exact`. The lockfile comparison against HEAD shows 561 entries added, **0 removed, 0 existing versions changed**. npm marks `jest`, RNTL and `test-renderer` as `devOptional` because `expo-router` declares RNTL as an optional peer; this is expected.
  - **Jest config (`package.json`):** `"jest": { "preset": "jest-expo" }` and `"test": "jest"`. Jest runs once and exits; it only watches if `--watch`/`--watchAll` is passed. No `transformIgnorePatterns` or other config was needed.
  - **TypeScript:** added `"types": ["jest"]` to `tsconfig.json`. This is **required** because TypeScript 6 no longer includes `@types/*` packages automatically when `types` isn't set: without it, typecheck failed with `TS2593: Cannot find name 'it'`. `strict`, `paths` and the Expo base config are unchanged.
  - **ESLint:** no change needed. `eslint-config-expo` turns `no-undef` off for TS files (the TypeScript compiler checks undefined names instead, and now knows the Jest globals). The test file is linted with 0 errors and 0 warnings. Tests must be `.ts`/`.tsx` (project convention); a `.js` test file would need Jest globals added to `eslint.config.js`.
  - **Utility + test:**
    - `src/utils/format-date.ts`: `formatDate(value: string | null | undefined): string | null`. It formats ISO dates (`YYYY-MM-DD`, e.g. APOD `date`) and ISO timestamps (e.g. Spaceflight News `published_at`) as `"12 Dec 2026"`. Date-only values are never shifted by the device time zone. Timestamps use the device-local date, and fractional seconds beyond milliseconds are trimmed before parsing so it doesn't depend on the JS engine. Missing, non-ISO or impossible dates return `null`.
    - `src/utils/__tests__/format-date-test.ts`: 18 test cases.
  - **RNTL readiness:** checked with a **temporary** test (deleted afterwards): `await render(<Text>…</Text>)` plus `toBeOnTheScreen()` passed.
    - A temporary test rendering the template `ThemedText` **failed**: `src/constants/theme.ts` imports `@/global.css` (web font variables), and Jest can't parse CSS (`SyntaxError: Unexpected token ':'`). No permanent test needs it yet, so no speculative config was added. This must be handled in **T04** (when `theme.ts` is reworked) or at the latest **T06** (first component test): either drop the web-only CSS import (web isn't a target), or add a `moduleNameMapper` for `\.css$` to a stub.
  - **Files created:** `src/utils/format-date.ts`, `src/utils/__tests__/format-date-test.ts`.
  - **Files modified:** `package.json`, `package-lock.json`, `tsconfig.json`, `README.md`, `CLAUDE.md` (§1.1, §3.10, §3.11 testing/tooling conventions), `AI_USAGE.md` (log row), `IMPLEMENTATION_PLAN.md`.
  - **Checks (actual results):**
    - `npm test` → exit 0, 1 suite, **18/18 tests passed**
    - `npm run lint` → exit 0
    - `npx eslint .` → exit 0
    - `npm run typecheck` → exit 0 (exit 2 before `types: ["jest"]` was added)
  - **Warnings / limitations:**
    - npm prints deprecation warnings for transitive packages (`glob@7/10/13`, `whatwg-encoding`).
    - `npm audit` now reports 22 moderate vulnerabilities, all in transitive dev/tooling packages. They weren't investigated individually; `npm audit fix --force` would downgrade Expo and must not be used.
    - Git shows "LF will be replaced by CRLF" notices.
    - The first `jest` run takes ~14 s (cold Babel cache); later runs take under 1 s.
  - **Manual verification:** run `npm test` (expect "Tests: 18 passed"), `npm run lint`, `npm run typecheck`. Optionally change one expected string in the test (e.g. `'1 Dec 2026'` → `'2 Dec 2026'`), run `npm test` to see it fail, then revert.
  - **Next task:** T03 (remove starter template, app identity). Its prerequisite (T01) is COMPLETED. T03 changes `app.json` name/slug, which depends on pending decision **D10**.

## T03 — Remove starter template content and set app identity
- **Status:** COMPLETED (2026-12-13)
- **Objective:** Remove Expo demo content and rename the app to Orbitly, leaving a minimal running app.
- **Why:** The template's Explore screen, demo components and assets are not part of Orbitly.
- **Prerequisites:** T01
- **Scope:**
  - Delete `src/app/explore.tsx`, demo-only components (`hint-row`, `web-badge`, `external-link` if unused, `animated-icon*`, `ui/collapsible` if unused), demo images (`react-logo*`, `expo-badge*`, `expo-logo`, `logo-glow`, `tutorial-web`, `tabIcons/`) and `scripts/reset-project.js` + its npm script. **Do not run** `reset-project` (it moves files into `example/`).
  - Replace `src/app/index.tsx` with a minimal Orbitly screen (title + tagline) and simplify `_layout.tsx`/`app-tabs` so the app still runs (tab structure is rebuilt properly in T09).
  - `app.json`: `name` → `"Orbitly"`; splash/adaptive-icon background colours → Orbitly deep-space colour. Keep `scheme: "orbitly"`. **Slug change only if the user approves** (see `CLAUDE.md` §10, D10).
- **Expected files:** `app.json`, `package.json`, `src/app/_layout.tsx`, `src/app/index.tsx`, `src/components/app-tabs*.tsx`, deletions listed above.
- **Technical considerations:** Search for imports of each file before deleting. Keep `themed-text`, `themed-view`, `use-theme`, `use-color-scheme`, `global.css`, `theme.ts`.
- **Acceptance criteria:** No template demo text remains; app starts in Expo Go showing "Orbitly"; standard checks pass.
- **Checks:** standard checks; `npx expo-doctor`.
- **Manual verification:** `npx expo start`, open in Expo Go → see the Orbitly placeholder home, no Explore tab.
- **Expected outcome:** Clean base to build on.
- **Outcome:**
  - **D10 (limited approval):** `app.json` `name` changed from `"ORBITLY"` to `"Orbitly"`. Slug `"ORBITLY"` was **kept** (slug change not approved). Scheme `"orbitly"` unchanged. There are no bundle/package identifiers in `app.json`, and none were added.
  - `app.json`: splash `backgroundColor` changed from `#208AEF` to `#0B0D17`, and Android `adaptiveIcon.backgroundColor` from `#E6F4FE` to `#0B0D17` (deep-space background; T04 should adopt it as the dark background token). Icon images were not changed. `userInterfaceStyle` was left as `automatic` for T04 to decide.
  - **Navigation:** `src/app/_layout.tsx` now renders `ThemeProvider` (unchanged logic) around a plain Expo Router `<Stack screenOptions={{ headerShown: false }} />`, replacing the template's `NativeTabs`-based `AppTabs`. The template's `app-tabs.tsx`/`app-tabs.web.tsx` hard-coded the deleted Explore route and `tabIcons/` images, so they were deleted (T09 had already planned to replace them).
  - **Splash:** removed `SplashScreen.preventAutoHideAsync()` from the root layout, because the only code that hid the splash (`AnimatedSplashOverlay` in `animated-icon.tsx`) was template demo code. Keeping the call would have left the splash screen up forever. The native splash now auto-hides; T15 must reintroduce controlled hiding.
  - **Home:** `src/app/index.tsx` is now a minimal centred screen with "Orbitly" (`ThemedText type="title"`) and "Explore Beyond the Ordinary." (`themeColor="textSecondary"`), using the existing `Spacing`/`MaxContentWidth` tokens and `SafeAreaView`.
  - **Deleted, after confirming each was only referenced by other deleted files:**
    - Route: `src/app/explore.tsx`.
    - Components: `src/components/hint-row.tsx`, `web-badge.tsx`, `external-link.tsx`, `animated-icon.tsx`, `animated-icon.web.tsx`, `animated-icon.module.css`, `ui/collapsible.tsx`, `app-tabs.tsx`, `app-tabs.web.tsx`.
    - Images: `assets/images/react-logo.png`, `react-logo@2x.png`, `react-logo@3x.png`, `expo-badge.png`, `expo-badge-white.png`, `expo-logo.png`, `logo-glow.png`, `tutorial-web.png`, `tabIcons/` (6 files).
    - Script: `scripts/reset-project.js` (+ the `reset-project` npm script). It was not run.
    - The empty `src/components/ui/` and `scripts/` folders were removed. Files were deleted with `rm`, not `git rm`.
  - **Preserved:** `src/constants/theme.ts`, `src/global.css`, `use-theme.ts`, `use-color-scheme(.web).ts`, `themed-text.tsx`, `themed-view.tsx`, ESLint/Jest/TS config, and `src/utils/format-date.ts` + test. `theme.ts` still imports `global.css`; that is left for T04.
  - **Files modified:** `app.json`, `package.json`, `src/app/_layout.tsx`, `src/app/index.tsx`, `CLAUDE.md` (D10, §3.6, §3.12), `README.md` (folder structure, scripts), `IMPLEMENTATION_PLAN.md`. **Files created:** none. **Dependencies:** none added or removed. `expo-device`, `expo-symbols`, `expo-glass-effect` and `@expo/ui` are now unused by app code but were kept (noted in `CLAUDE.md` §3.12 for T40).
  - **Checks (actual results):**
    - `npm test` → exit 0, 18/18 passed
    - `npm run lint` → exit 0
    - `npx eslint .` → exit 0
    - `npm run typecheck` → exit 0
    - `npx expo-doctor` (expo-doctor 1.21.9, fetched by npx) → "20/20 checks passed. No issues detected!"
    - `npx expo export --platform android --output-dir <scratchpad>` → exit 0: the Android Hermes bundle (2.9 MB) built successfully. The output was written outside the repo.
    - A grep for references to the deleted names in `.ts/.tsx/.js/.json` (excluding the lockfile) → none.
  - **Not verified by Claude:** launching on a device or in Expo Go. The user must check this.
  - **Manual verification:**
    1. `npx expo start` (use `npx expo start --clear` if Metro shows stale routes), then open in Expo Go.
    2. The native splash (deep-space colour, still the template splash image) should hide automatically.
    3. You should then see a single screen with "Orbitly" and "Explore Beyond the Ordinary." centred, with no tab bar and no Explore screen.
    4. The text follows the device's light/dark mode (the T04 design system isn't applied yet).
    5. The Expo Go app list / dev menu shows the name "Orbitly".
  - **Next task:** T04 (design tokens). Its prerequisite (T03) is COMPLETED.

## T04 — Design tokens (colours, spacing, typography, radii)
- **Status:** COMPLETED (2026-12-13)
- **Objective:** Turn `src/constants/theme.ts` into Orbitly's design system.
- **Why:** Assignment requires centralised theme colours, spacing and typography.
- **Prerequisites:** T03
- **Scope:**
  - Space palette (dark default): background, surface, surfaceElevated, border, text, textSecondary, textMuted, primary/accent (e.g. nebula violet / cyan), success, warning (offline banner), danger, overlay.
  - Keep a light palette with the same keys (for bonus dark-mode toggle).
  - `Spacing`, `Radius`, `Typography` scale (display/title/heading/body/caption/label), `TouchTarget = 48`, `MaxContentWidth`.
  - Update `useTheme`, `ThemedText` (new type variants mapped to typography tokens), `ThemedView`.
  - **Jest compatibility (found in T02):** `theme.ts` currently imports `@/global.css`, which Jest can't parse, so any component test that imports the theme fails. Either remove the web-only CSS import (and `src/global.css` if unused) or add a `moduleNameMapper` stub for `\.css$`. Choose one, and verify by rendering a themed component in a test.
  - `app.json` `userInterfaceStyle`: decide `"dark"` vs `"automatic"` per D8 and record it.
- **Expected files:** `src/constants/theme.ts`, `src/hooks/use-theme.ts`, `src/components/themed-text.tsx`, `src/components/themed-view.tsx`, `app.json`.
- **Technical considerations:** Check colour contrast (WCAG AA for body text). No new dependencies. Custom fonts are optional and out of scope unless approved.
- **Acceptance criteria:** All tokens exported and typed; no hard-coded colours in the updated components; standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** Home placeholder renders with the new dark space background and text colours.
- **Expected outcome:** Single source of truth for styling.
- **Outcome:**
  - **D8 approved** (dark default, full light palette kept). `app.json` `userInterfaceStyle` changed from `automatic` to `dark`. `npx expo config --type introspect` confirms iOS `UIUserInterfaceStyle: Dark` and the Android `expo_system_ui_user_interface_style` resource (`expo-system-ui` is installed). Name, slug (`ORBITLY`), scheme and splash config are unchanged.
  - **`src/constants/theme.ts`** exports:
    - `Colors.dark` / `Colors.light`, with 14 identical keys checked via `satisfies Record<ColorSchemeName, Palette>`: `background, surface, surfaceElevated, border, text, textSecondary, textMuted, primary, onPrimary, accent, success, warning, danger, overlay`. `onPrimary` was added beyond the requested list, because T06 buttons need a text colour on `primary`.
    - Types `ColorSchemeName`, `ThemeColors`, `ThemeColor`, `TypographyVariant`, plus `DefaultColorScheme = 'dark'`.
    - `Spacing`: unchanged keys/values `half 2, one 4, two 8, three 16, four 24, five 32, six 64`; existing consumers unaffected.
    - `Radius`: `sm 8, md 12, lg 20, full 9999` (pills/circles).
    - `Typography`: `display 34/41 w700, title 28/34 w700, heading 20/26 w600, body 16/24 w400, caption 13/18 w400, label 14/20 w600`, using system fonts.
    - `Fonts` (kept as-is; system font families, with web values from `global.css`), `TouchTarget = 48`, `MaxContentWidth = 800` (unchanged).
    - **Removed:** `BottomTabInset` (no consumers; it only existed for the removed NativeTabs).
  - **Palettes:**
    - Dark: background `#0B0D17`, surface `#151A2D`, surfaceElevated `#1F2640`, border `#2E3654`, text `#F4F6FF`, textSecondary `#B6BED8`, textMuted `#8F97B5`, primary `#8C7CFF`, onPrimary `#0B0D17`, accent `#3DD6F5`, success `#34D399`, warning `#FBBF24`, danger `#F87171`, overlay `rgba(11, 13, 23, 0.72)`.
    - Light: background `#F5F6FB`, surface `#FFFFFF`, surfaceElevated `#ECEFF7`, border `#D3D8E8`, text `#0B0D17`, textSecondary `#3B4360`, textMuted `#5B6380`, primary `#5A45DB`, onPrimary `#FFFFFF`, accent `#0B6F8A`, success `#04775A`, warning `#9A5B04`, danger `#B42323`, overlay `rgba(11, 13, 23, 0.5)`.
  - **Contrast check:** a node script using the WCAG 2.x relative-luminance formula. Every text and semantic colour is ≥ 4.5:1 on background, surface and surfaceElevated in both palettes:
    - lowest dark: primary on surfaceElevated 4.57
    - lowest light: warning on surfaceElevated 4.71
    - onPrimary on primary: 5.94 (dark) / 6.35 (light)
    - **Exception:** `border` is 1.63:1 (dark) / 1.32:1 (light). It is decorative only and below the 3:1 non-text minimum, so T06 inputs must not rely on `border` alone.
  - **`useTheme()`** returns `Colors[DefaultColorScheme]`. It **deliberately ignores the device scheme**: Expo docs say `userInterfaceStyle` applies to native builds (Android needs `expo-system-ui`), and don't state that it applies in Expo Go. The fixed palette guarantees dark everywhere. `src/hooks/use-color-scheme(.ts|.web.ts)` are now unused but were kept for the bonus toggle (T42).
  - **`ThemedText` API change:**
    - `type` is now `display | title | heading | body | caption | label` (default `body`), mapped to `Typography`. `themeColor` (default `text`) is kept.
    - The old variants `default, small, smallBold, subtitle, link, linkPrimary, code` were removed. Their only consumer (Home `type="title"`) was migrated to `type="display"` to keep the large brand title.
  - **`ThemedView` API change:** `type` is now a `SurfaceColor` (`background | surface | surfaceElevated | overlay`, default `background`). The unused, non-functional `lightColor`/`darkColor` props were removed.
  - **`src/app/_layout.tsx`:**
    - The navigation `ThemeProvider` now uses `DarkTheme` with Orbitly's palette (primary, background, card = surface, text, border, notification = danger), independent of the device setting.
    - Added `<StatusBar style="light" />` (`expo-status-bar`, already installed) so status-bar icons stay readable on the dark background when the phone is in light mode.
  - **Jest CSS fix:** `package.json` `jest.moduleNameMapper` `{"\\.css$": "<rootDir>/test/style-mock.js"}` → `test/style-mock.js` (`module.exports = {}`). Jest merges this with `jest-expo`'s own mappers and checks project entries first. Metro ignores the Jest config; the Android export still bundles the real `global.css`. Proof: `npx jest --config '{"preset":"jest-expo"}' src/components` still fails with `SyntaxError: Unexpected token ':'`, while the project config passes.
  - **New test:** `src/components/__tests__/themed-components-test.tsx` (7 tests):
    - dark default + `#0B0D17`
    - light/dark key parity
    - ThemedText default body typography + text colour
    - ThemedText display + textSecondary
    - style override
    - ThemedView renders children on background
    - ThemedView `type="surface"`
  - **Files created:** `test/style-mock.js`, `src/components/__tests__/themed-components-test.tsx`.
  - **Files modified:** `src/constants/theme.ts`, `src/hooks/use-theme.ts`, `src/components/themed-text.tsx`, `src/components/themed-view.tsx`, `src/app/_layout.tsx`, `src/app/index.tsx`, `app.json`, `package.json`, `CLAUDE.md`, `README.md`, `IMPLEMENTATION_PLAN.md`. **Deleted:** none. **Dependencies:** none added or removed.
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → exit 0, 2 suites, **25/25 passed** (18 format-date + 7 themed components)
    - `npm run lint` → exit 0
    - `npx eslint .` → exit 0
    - `npm run typecheck` → exit 0
    - `npx expo export --platform android --output-dir <scratchpad>` → exit 0 (Hermes bundle 2.9 MB)
    - A grep for hex/rgb literals in `src` outside `theme.ts` (excluding tests) → none
  - **Not verified by Claude:** the appearance in Expo Go (the user must check).
  - **Manual verification:** run `npx expo start --clear` and open in Expo Go. Expect:
    - a `#0B0D17` deep-space background
    - a large bold white "Orbitly" title (34 pt) and a light grey-blue tagline
    - light status-bar icons
    - the same dark look with the phone in **light** mode
    - no crash or blank screen
  - **Next task:** T05 (Feather icons + `Icon` component). Its prerequisite (T04) is COMPLETED.

## T05 — Feather icon setup and `Icon` component
- **Status:** COMPLETED (2026-12-13)
- **Objective:** Add Feather icons through one reusable `Icon` component.
- **Why:** Assignment mandates Feather icons.
- **Prerequisites:** T04
- **Scope:**
  - Check Expo SDK 58 icon guide + `@react-native-vector-icons/feather` README. Install via `npx expo install`. Confirm it renders in Expo Go (or note dev-build requirement). If it doesn't work in the current workflow, fall back to `@expo/vector-icons/Feather` and record why in `CLAUDE.md` §3.6.
  - `src/components/ui/icon.tsx`: typed `name` (Feather glyph names), `size`, `color` defaulting to theme tokens.
  - **Context from T04:**
    - Colour props should accept a `ThemeColor` key (e.g. `'textSecondary'`) resolved through `useTheme()`, rather than raw hex values.
    - The `jest-expo` preset maps `react-native-vector-icons(/…)` to `@expo/vector-icons` in Jest. Check how this interacts with the chosen package (`@react-native-vector-icons/feather` uses a different, scoped name, so it isn't affected by that mapper). Add an RNTL render test for `Icon`.
- **Expected files:** `package.json`, `src/components/ui/icon.tsx`.
- **Acceptance criteria:** An icon renders on the placeholder Home on a device; `name` is type-checked; standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** See a Feather icon (e.g. `star`) on screen in Expo Go.
- **Expected outcome:** Icons ready for tabs, buttons and cards.
- **Outcome:**
  - **Package: `@react-native-vector-icons/feather` 14.0.0** (in `dependencies`; pulls in `@react-native-vector-icons/common` 14.0.0). No fallback was needed and `@expo/vector-icons` was not installed.
    - Sources: Expo icon guide ("`@expo/vector-icons` will be deprecated and is not recommended"); Expo blog "Moving away from @expo/vector-icons" (new packages "work in all important contexts—Expo Go, dev builds…", integrating with `expo-font`); the package's `SETUP-EXPO.md` (root entry: "Metro bundles it as a JS asset… `expo-font` registers it… No native configuration or config plugin needed — this is the only option that works with Expo Go"; `/static` "does not work with Expo Go").
    - Peers: `expo-font` (installed ~58.0.12), `react`, `react-native`; the others are optional.
  - **Config plugin removed:** `npx expo install` auto-added `"@react-native-vector-icons/feather"` to `app.json` `plugins`. Its `app.plugin.js` only adds `Feather.ttf` to iOS `UIAppFonts` for the `/static` entry, and the package README says to add it "if you use static imports". Orbitly uses the root entry, so the entry was removed and `app.json` is back to its T04 state. `npx expo-doctor` passed 20/20 afterwards.
  - **`src/components/ui/icon.tsx`:** `Icon({ name, size = 24, color = 'text', accessibilityLabel?, testID? })`.
    - `name: IconName` (= the package's exported `FeatherIconName`, 287 glyphs).
    - `color: ThemeColor`, resolved through `useTheme()`. No hex values are allowed.
    - Exports `Icon`, `IconName`, `IconProps`, `DefaultIconSize = 24`.
    - Decorative by default (hidden from screen readers). Passing `accessibilityLabel` exposes it as `role="image"`.
    - Renders the package's `Feather` (root import) and is the **only** file that imports the icon package.
  - **Home:** `<Icon name="star" size={32} color="accent" />` above the "Orbitly" title.
  - **Tests:** `src/components/ui/__tests__/icon-test.tsx`, 6 tests using the **real package (no mock)**:
    - correct glyph character + `fontFamily: 'Feather'`
    - a different name gives a different glyph
    - default size 24 + `text` colour
    - explicit size 32 + `primary`
    - decorative icons are hidden from screen readers
    - a labelled icon is queryable as `image` "Offline"
    - plus a compile-time `@ts-expect-error` invalid-name check enforced by `npm run typecheck`
  - **Jest:** the package resolves and renders under `jest-expo` with **no** `transformIgnorePatterns` change and no mock (the README's Jest steps were not needed). Decorative icons need `{ includeHiddenElements: true }` in RNTL queries.
  - **Files created:** `src/components/ui/icon.tsx`, `src/components/ui/__tests__/icon-test.tsx`. **Files modified:** `package.json`, `package-lock.json`, `src/app/index.tsx`, `CLAUDE.md`, `README.md`, `IMPLEMENTATION_PLAN.md`. `app.json`: no net change (plugin added by the installer, then removed). **Deleted:** none.
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → exit 0, 3 suites, **31/31 passed** (25 previous + 6 new)
    - `npm run lint` → exit 0
    - `npm run typecheck` → exit 0
    - Temporary file with `<Icon name="rocket" />` and `color="#ff0000"` → `tsc` errors TS2820 / TS2322 as intended (file deleted; typecheck exit 0 afterwards)
    - `npx expo export --platform android` → exit 0; the asset list includes `@react-native-vector-icons/feather/fonts/Feather.ttf (56KB)`
    - `npx expo-doctor` → 20/20 passed
  - **Not verified by Claude:** rendering in Expo Go. The successful bundle export does **not** prove the font loads at runtime in Expo Go. The user must check.
  - **Warnings:** `npm audit` still reports 22 moderate issues (unchanged from T02; transitive tooling).
  - **Manual verification:** run `npx expo start --clear` and open in Expo Go. Expect:
    - a cyan (`#3DD6F5`) Feather star (32 dp) above "Orbitly"
    - no "fontFamily 'Feather' is not a system font" / missing-font warning or red screen
    - the same deep-space screen as T04
    - If the star shows as an empty box or "?", the font didn't load. Report this; the planned fallback is `@expo/vector-icons/Feather`.
  - **Next task:** T06 (Button, IconButton, TextField). Its prerequisite (T05) is COMPLETED.

## T06 — Core interactive UI components
- **Status:** COMPLETED (2026-12-13)
- **Objective:** Build `Button` (primary/secondary/ghost, loading, disabled), `IconButton`, and `TextField` (label, error text, secure entry toggle).
- **Why:** Reused by auth forms, details and favourites; enforce ≥48dp touch targets once.
- **Prerequisites:** T05
- **Scope:** `src/components/ui/button.tsx`, `icon-button.tsx`, `text-field.tsx`; accessibility props; pressed states; use tokens only. One RNTL test (e.g. Button disabled/loading does not fire `onPress`). RNTL v14: `await render(...)`, `await fireEvent.press(...)`. The CSS import is now handled by the Jest mapper (T04). Use `onPrimary` for text on `primary` buttons. `IconButton` wraps the T05 `Icon` (`name: IconName`, `color: ThemeColor`) inside a ≥ 48 dp `Pressable`. Put `accessibilityLabel` on the Pressable and keep the inner `Icon` decorative (no label). Inputs need a visible boundary of ≥ 3:1: `border` is only 1.63:1, so use e.g. `textMuted` for the input outline or the focus state.
- **Acceptance criteria:** Components have min height/width 48; RNTL test passes; standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** Temporarily visible on the placeholder Home (remove before finishing) **or** verified via test only — state which.
- **Expected outcome:** Consistent controls for the rest of the app.
- **Outcome:**
  - **Verification mode: tests only.** No screen uses the components yet, so the Home screen is unchanged. They become visible in T13 (Login).
  - **`src/components/ui/button.tsx`:** `Button({ label, onPress, variant?: 'primary' | 'secondary' | 'ghost' = 'primary', disabled?, loading?, accessibilityHint?, style?, testID? })`.
    - Variants:
      - primary = `primary` background + `onPrimary` text (5.94:1)
      - secondary = transparent + `primary` outline/text
      - ghost = transparent + `primary` text
    - `Pressable` with `minHeight`/`minWidth` = `TouchTarget`, `Radius.md`, `Typography.label`, `role="button"`, `accessibilityLabel={label}`, `accessibilityState={{ disabled, busy }}`.
    - **loading**: `ActivityIndicator` (testID `${testID}-spinner`) overlays an invisible label so the width doesn't jump. Presses are blocked (`disabled={disabled || loading}`).
    - Pressed: primary → `Opacity.pressed`; others → `surfaceElevated` background. Disabled → `Opacity.disabled`.
    - No size variants (not in the T06 spec).
  - **`src/components/ui/icon-button.tsx`:** `IconButton({ icon: IconName, accessibilityLabel (required), onPress, color?: ThemeColor = 'text', size?, disabled?, accessibilityHint?, style?, testID? })`.
    - A ≥ 48×48 `Pressable` (`Radius.full`, `surfaceElevated` when pressed) wrapping the shared decorative `Icon`. The label lives only on the Pressable.
    - It does not import the icon package.
  - **`src/components/ui/text-field.tsx`:** `TextField({ label, error?, secure?, containerStyle?, ...TextInputProps })`.
    - Controlled (`value` + `onChangeText`) or uncontrolled (`defaultValue`); other `TextInput` props pass through. `style`, `secureTextEntry`, `placeholderTextColor` and `accessibilityLabel` are owned by the component.
    - Outline:
      - at rest: `textMuted`, 1 dp (6.70:1)
      - focused: `primary`, 2 dp (5.94:1)
      - error: `danger`, 2 dp (7.00:1)
      - The left padding compensates for the thicker outline so the text doesn't shift. The `border` token is **not** used.
    - `surface` background, `textMuted` placeholder, `primary` cursor/selection.
    - The visible label is hidden from screen readers. The `TextInput` gets `accessibilityLabel={label}`; the error is exposed via `accessibilityHint` and an `accessibilityLiveRegion="polite"` error `Text`; `accessibilityState.disabled` follows `editable`.
    - `secure` → `secureTextEntry` plus an `IconButton` (`eye`/`eye-off`, labels "Show {label}"/"Hide {label}").
  - **New tokens in `theme.ts`:** `Opacity = { pressed: 0.85, disabled: 0.4 }`, `BorderWidth = { default: 1, focused: 2 }`, shared by the three components. No new colours.
  - **Tests (20 new, real `Icon`, no mocks):**
    - `button-test.tsx` (7): label/role + press; 48 dp; disabled blocks press + announced; loading = spinner + busy + blocked + invisible label; no spinner when idle; primary colours; secondary/ghost colours.
    - `icon-button-test.tsx` (5): label on the button + real glyph; inner icon decorative (no `image` role, hidden, coloured); 48 dp with a 16 dp icon; press; disabled blocks press.
    - `text-field-test.tsx` (8): label + placeholder + 48 dp; controlled value + `onChangeText`; outline at rest/focus/blur; error text + red outline + hint; hint without error; secure toggle hides/shows via accessible buttons; no toggle when not secure; `editable={false}` → disabled.
  - **Mutation check:** temporarily removing `disabled` from both Pressables made 3 tests fail (Button disabled, Button loading, IconButton disabled). The files were restored byte-identical (`cmp`).
  - **Files created:** `src/components/ui/button.tsx`, `icon-button.tsx`, `text-field.tsx`, `__tests__/button-test.tsx`, `__tests__/icon-button-test.tsx`, `__tests__/text-field-test.tsx`. **Modified:** `src/constants/theme.ts` (Opacity, BorderWidth), `CLAUDE.md`, `README.md`, `IMPLEMENTATION_PLAN.md`. **Deleted:** none. **Dependencies:** none.
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → exit 0, 6 suites, **51/51 passed** (31 previous + 20 new)
    - `npm run lint` → exit 0
    - `npm run typecheck` → exit 0
    - `npx expo export --platform android` → exit 0 (2.9 MB). The new components aren't imported by any route yet, so they aren't in the bundle. The export only proves the app still builds.
    - `npx expo-doctor` → 20/20
    - No hex/rgb literals in `src/components/ui` (excluding tests)
  - **Not verified:** on-device appearance and behaviour (keyboard, focus ring, spinner animation, password toggle on real hardware). This will first be possible in T13.
  - **Manual verification (Expo Go):** run `npx expo start --clear`. Expect the Home screen **unchanged** from T05 (cyan star, Orbitly, tagline) and no crash. There is nothing new to see on screen in this task.
  - **Next task:** T07 (Screen container + state views). Its prerequisite (T06) is COMPLETED. `ErrorState` should reuse `Button` (e.g. `variant="secondary"`, label "Retry"), and `EmptyState`'s optional action can use `Button`. Use `Icon` for state illustrations.

## T07 — Screen container and state-view components
- **Status:** COMPLETED (2026-12-13)
- **Objective:** Build `Screen` (safe area + background + max width), `Card` surface, `LoadingState`, `ErrorState` (message + Retry button), `EmptyState` (icon + message + optional action).
- **Why:** Home, Details and Favourites all need loading/error/empty/retry states.
- **Prerequisites:** T06
- **Scope:** `src/components/ui/screen.tsx`, `card.tsx`, `state-views.tsx` (or one file per view). RNTL test: `ErrorState` calls `onRetry`.
- **Acceptance criteria:** Components are token-driven and responsive (max width on tablets); test passes; standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** Via tests (no screen uses them yet) — say so in the report.
- **Expected outcome:** Reusable state handling.
- **Outcome:**
  - **Verification: tests only**, as specified. No screen uses these components yet, and the Home screen is unchanged.
  - **`src/components/ui/screen.tsx`:** `Screen({ children, scrollable? = false, edges? = ['top','right','bottom','left'], padded? = true, contentStyle?, testID? })`.
    - Root: `SafeAreaView` from `react-native-safe-area-context` (~5.11.1, already installed; Expo Router provides the provider; in Expo Go), filled with the `background` token.
    - Content: `width: '100%'`, `maxWidth: MaxContentWidth`, `alignSelf: 'center'` (centred on tablets), `paddingHorizontal: Spacing.three` when `padded`.
    - `scrollable` wraps the content in a `ScrollView` (`flexGrow: 1`, `keyboardShouldPersistTaps="handled"` for forms). It defaults to `false` so FlatList screens don't nest lists in a ScrollView.
    - `edges`: drop `'top'` under a header and `'bottom'` on tab screens.
  - **`src/components/ui/card.tsx`:** `Card({ children, padded? = true, style?, testID? })`. A plain (non-pressable) `View` with `surface` background, decorative `border` outline (`BorderWidth.default`), `Radius.md`, `overflow: 'hidden'` (images stay inside the corners), and `Spacing.three` padding unless `padded={false}`. Interactive cards (T23) should wrap it in their own Pressable.
  - **`src/components/ui/state-views.tsx`** (one file: the three views share a private `StateContainer` with centred column, `gap: Spacing.three`, `padding: Spacing.four`, 48 dp illustrative icon):
    - `LoadingState({ message?, testID? })`: large `ActivityIndicator` in `primary` (testID `${testID}-spinner`) plus optional message (`textSecondary`). The container is a single accessible element with `role="progressbar"`, label = message or "Loading", `busy: true` and a polite live region.
    - `ErrorState({ message, onRetry, title? = 'Something went wrong', retryLabel? = 'Retry', testID? })`: `alert-triangle` icon (`danger`), heading + message grouped as one `role="alert"` element (polite live region), and a primary `Button` that calls `onRetry`. No retry logic inside.
    - `EmptyState({ icon: IconName, title, message?, action?: { label, onPress }, testID? })`: muted icon, heading, optional message, and an optional `secondary` `Button` (none rendered without `action`).
  - **Tokens used:** `Colors` via `useTheme` (`background`, `surface`, `border`, `primary`, `danger`, `textMuted`, `textSecondary`, `text`), `Spacing`, `Radius.md`, `BorderWidth.default`, `MaxContentWidth`, `Typography` (via `ThemedText` `heading`/`body`). No new tokens, no colour literals.
  - **Tests (18 new; real `Button`/`Icon`/`SafeAreaView`, no mocks):**
    - `screen-test.tsx` (6): children + background; max width/centring/padding; `padded={false}` + `contentStyle`; scrollable = `RCTScrollView` with the same limits + `keyboardShouldPersistTaps`; not scrollable by default; default/custom safe-area edges.
    - `card-test.tsx` (3): children + surface/outline/radius/padding; `padded={false}` + layout style; not interactive.
    - `state-views-test.tsx` (9): Loading — progressbar/busy/label + spinner size/colour; message as visible text and accessible name. Error — title/message/Retry/danger icon; alert role; Retry calls `onRetry` exactly once; custom title/label. Empty — icon/title/message; no button without action; action rendered and called.
  - **Jest discoveries:**
    - (a) The real `SafeAreaView` renders without `react-native-safe-area-context/jest/mock` and reports `edges` in object form (`{ top: 'additive', right: 'off', … }`).
    - (b) React Native's Jest `ScrollView` mock keeps `contentContainerStyle` as a prop on the `RCTScrollView` host instead of styling the inner view, so tests assert `StyleSheet.flatten(scrollView.props.contentContainerStyle)`.
    - (c) The first cold run of a suite that renders `ScrollView` can exceed Jest's 5 s default timeout while Babel transforms it. It passed on warm runs and in the full suite; if it recurs in CI, raise `testTimeout`.
  - **Mutation check:** replacing the Retry handler and the empty-state action with no-ops made 3 tests fail. The file was restored byte-identical (`cmp`).
  - **Files created:** `src/components/ui/screen.tsx`, `card.tsx`, `state-views.tsx`, `__tests__/screen-test.tsx`, `__tests__/card-test.tsx`, `__tests__/state-views-test.tsx`. **Modified:** `CLAUDE.md`, `README.md`, `IMPLEMENTATION_PLAN.md`. **Deleted:** none. **Dependencies:** none.
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → exit 0, 9 suites, **69/69 passed** (51 previous + 18 new)
    - `npm run lint` → exit 0
    - `npm run typecheck` → exit 0
    - `npx expo export --platform android` → exit 0. The bundle hash is identical to T06 because no route imports the new components yet, so this only proves the app still builds.
    - `npx expo-doctor` → 20/20
  - **Not verified:** on-device rendering (safe-area insets on notched phones, tablet centring). This becomes checkable once screens use `Screen` (T09/T13).
  - **Manual verification (Expo Go):** run `npx expo start --clear`. The Home screen should be **unchanged** (star, Orbitly, tagline). There is nothing new on screen in this task.
  - **Next task:** T08 (Redux store foundation). Its prerequisite (T03) is COMPLETED.

## T08 — Redux Toolkit store foundation
- **Status:** COMPLETED (2026-12-13)
- **Objective:** Install Redux Toolkit + React Redux, create the store and typed hooks, wrap the app in `Provider`.
- **Why:** Required state-management approach; needed by auth and API layers.
- **Prerequisites:** T03
- **Scope:**
  - `npx expo install @reduxjs/toolkit react-redux`.
  - `src/store/index.ts` (`configureStore`, `RootState`, `AppDispatch`), `src/store/hooks.ts` (`useAppDispatch`, `useAppSelector`).
  - `src/services/api/base-api.ts`: empty `createApi` (`baseApi`) with `fetchBaseQuery` placeholder base (endpoints injected later via `injectEndpoints`), registered in the store with its middleware.
  - Wrap root layout with `<Provider>`.
- **Expected files:** `src/store/*`, `src/services/api/base-api.ts`, `src/app/_layout.tsx`, `package.json`.
- **Technical considerations:** One `createApi` instance with injected endpoints (RTK Query recommendation) — but news/APOD/DummyJSON have different base URLs, so use per-endpoint full URLs or a small custom base query; decide here and record it.
- **Acceptance criteria:** App runs with the Provider; standard checks pass; a store test verifies the store initialises.
- **Checks:** standard checks.
- **Manual verification:** App still launches normally.
- **Expected outcome:** State layer ready.
- **Outcome:**
  - **Installed** (`npx expo install`, both in `dependencies`): `@reduxjs/toolkit` ^2.16.0 → 2.16.0, `react-redux` ^9.3.1 → 9.3.1.
    - Lockfile vs HEAD: 10 added (`@reduxjs/toolkit`, `react-redux`, `redux` 5.0.1, `redux-thunk`, `reselect`, `immer` 11.2.14, `use-sync-external-store`, `@standard-schema/*`, `@types/use-sync-external-store`), 0 removed, 0 versions changed.
    - The packages ship their own types; no `@types` needed.
    - Docs checked: Redux TS Quick Start, "Writing Tests" (`setupStore` factory), RTK Query code-splitting, `fetchBaseQuery` and `setupListeners` (redux.js.org, which the old RTK/React-Redux hosts now redirect to).
  - **`src/services/api/base-api.ts`:** `baseApi = createApi({ reducerPath: 'api', baseQuery: fetchBaseQuery(), endpoints: () => ({}) })`. Features add endpoints with `baseApi.injectEndpoints` (T12, T21, T22). No endpoints, tag types or timeout yet (timeout + error mapping in T19).
  - **Base-URL decision (the plan's open question):** use a single `baseApi` whose base query has **no `baseUrl`**; every endpoint passes an **absolute https URL** from the central config (T18).
    - Verified in the installed source: `joinUrls` returns the URL unchanged when the base is empty or the URL is absolute.
    - A custom multi-host base query was rejected as unnecessary.
    - The docs' "always specify `baseUrl`" advice assumes a web page origin; React Native has none, so relative URLs can't work.
    - Recorded as D11 in `CLAUDE.md`.
  - **`src/store/index.ts`:** `rootReducer = combineReducers({ [baseApi.reducerPath]: baseApi.reducer })`, `setupStore(preloadedState?)` (`configureStore` + `getDefaultMiddleware().concat(baseApi.middleware)`), types `RootState`, `PreloadedState`, `AppStore`, `AppDispatch`, and the app singleton `store = setupStore()`.
  - **`src/store/hooks.ts`:** `useAppDispatch = useDispatch.withTypes<AppDispatch>()`, `useAppSelector = useSelector.withTypes<RootState>()` (current React-Redux recommendation; separate file avoids circular imports).
  - **`src/app/_layout.tsx`:** wrapped in `<Provider store={store}>` (outermost; ThemeProvider/StatusBar/Stack unchanged).
  - **Not added (later tasks):** slices, `setupListeners`/refetch-on-reconnect (T35, needs NetInfo), persistence.
  - **Jest config change (required):**
    - `jest-expo` resolves packages with the `react-native` export condition, under which `immer`, `@reduxjs/toolkit` and `react-redux` ship ESM builds. Jest failed with "Must use import to load ES Module: …immer.legacy-esm.js".
    - Fix: `transformIgnorePatterns` in `package.json` = jest-expo's three default patterns copied **verbatim**, with `immer|@reduxjs/toolkit|react-redux` appended to the allow-list. A custom value replaces (not merges) the preset's list, so future additions must keep the copied defaults.
  - **Tests (6 new):**
    - `src/store/__tests__/store-test.ts` (5): initial state = only the `api` slice with empty queries/mutations; independent stores per `setupStore()`; an injected test-only endpoint runs through the middleware, uses the absolute URL unchanged (`Request.url`), caches the result, and a second subscriber is served from cache (1 fetch); a 503 is stored as an error without throwing; preloaded state.
    - `src/store/__tests__/hooks-test.tsx` (1): `useAppSelector`/`useAppDispatch` inside `<Provider>` read state and dispatch.
    - `fetch` is stubbed with `jest.spyOn(globalThis, 'fetch')`; there is no real network access.
  - **Test hygiene findings:**
    - (a) RTK's default `autoBatchEnhancer` notifies via `requestAnimationFrame`, which React Native's Jest setup implements as `setTimeout(0)`. The last dispatch otherwise produced "accessing the Jest environment after it has been torn down" (stack: `@react-native/jest-preset/jest/setup.js:61`). Fixed in the test by awaiting one macrotask in `afterEach`.
    - (b) Stores created in tests are reset with `baseApi.util.resetApiState()` in `afterEach`.
    - Both patterns are documented in `CLAUDE.md` §3.15.
  - **Mutation check:** removing `baseApi.middleware` from the store made 3 store tests fail. The file was restored byte-identical (`cmp`).
  - **Files created:** `src/services/api/base-api.ts`, `src/store/index.ts`, `src/store/hooks.ts`, `src/store/__tests__/store-test.ts`, `src/store/__tests__/hooks-test.tsx`. **Modified:** `src/app/_layout.tsx`, `package.json` (deps + `transformIgnorePatterns`), `package-lock.json`, `CLAUDE.md`, `README.md`, `IMPLEMENTATION_PLAN.md`. **Deleted:** none.
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → exit 0, 11 suites, **75/75 passed** (69 previous + 6 new). Three consecutive runs passed, plus one run after `npx jest --clearCache` (cold).
      - **One earlier full run (immediately after the middleware mutation check was reverted) reported `1 failed, 74 passed`.** The failing test wasn't captured by my filtered output and couldn't be reproduced in 7 later runs (warm and cold). Recorded as an unexplained one-off; watch for recurrence.
    - `npm run lint` → exit 0
    - `npm run typecheck` → exit 0
    - `npx expo export --platform android` → exit 0. The bundle grew 2.9 MB → 3.2 MB because the root layout now imports the store, so Redux **is** bundled.
    - `npx expo-doctor` → 20/20
  - **Manual verification (Expo Go):** run `npx expo start --clear`. Expect the Home screen **unchanged** (star, Orbitly, tagline) with **no red error screen**. The Provider has no visible output, so the only meaningful manual check is that the app still starts with Redux in the root layout. Store behaviour is covered by the tests.
  - **Next task:** T09 (navigation skeleton). Prerequisites T05, T07, T08 are all COMPLETED. T09 adds the first slice (`features/auth/auth-slice.ts`) to `rootReducer`.

## T09 — Navigation skeleton (auth group, tabs, details route, typed params)
- **Status:** COMPLETED (2026-12-13)
- **Objective:** Build the final route structure with an auth guard driven by Redux.
- **Why:** Required: separate auth flow, bottom tabs (Home, Favourites), Home → Details stack, typed params.
- **Prerequisites:** T05, T07, T08
- **Scope:**
  - `features/auth/auth-slice.ts` minimal: `{ status: 'restoring' | 'signedOut' | 'signedIn', user: AuthUser | null }` (no API yet).
  - Routes: `src/app/_layout.tsx` (Stack with `Stack.Protected guard={signedIn}` for `(app)` and `guard={!signedIn}` for `(auth)`), `(auth)/_layout.tsx`, `(auth)/login.tsx`, `(auth)/register.tsx` (simple screens with headings), `(app)/_layout.tsx` (Stack), `(app)/(tabs)/_layout.tsx` (expo-router `Tabs` with Feather icons: Home `home`, Favourites `heart`, Profile `user`), `(app)/(tabs)/index.tsx`, `favourites.tsx`, `profile.tsx`, `(app)/discovery/[id].tsx` reading `useLocalSearchParams<{ id: string }>()`.
  - Replace the temporary root `Stack` + `src/app/index.tsx` placeholder from T03 (`app-tabs*` were already deleted in T03). Move the Home content into `(app)/(tabs)/index.tsx`.
  - A temporary dev-only way to flip `signedIn` is **not** allowed in production code — instead verify the guard via a unit test of the slice and by temporarily setting initial state during manual check (revert before finishing).
- **Expected files:** routes listed above, `src/features/auth/auth-slice.ts`, `src/features/auth/types.ts`.
- **Technical considerations:** Verify `Stack.Protected` + `Tabs` APIs in SDK 58 router docs. Tab bar uses theme tokens; tab items ≥48dp.
- **Acceptance criteria:** Signed-out → login screen only; signed-in → tabs; navigating to `/discovery/news-1` shows the ID; typed routes compile; standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** Launch → Login screen appears (status `signedOut`). Report explains how the signed-in path was checked.
- **Expected outcome:** Navigation backbone matching the assignment.
- **Outcome:**
  - **Docs checked (SDK 58):** protected routes, JS tabs, stack, typed routes, testing, URL params, and the SDK 57→58 router migration.
    - SDK 58 changes applied: `initialRouteName` → `unstable_settings.anchor`; `renderRouter` is async (RNTL ≥ 14); iOS 26 stack headers are transparent by default.
  - **Route tree** (URL in brackets):
    ```
    src/app/_layout.tsx                  Provider → ThemeProvider → StatusBar → RootNavigator (Stack, headerShown false)
                                           Stack.Protected guard={isSignedIn}  → (app)
                                           Stack.Protected guard={!isSignedIn} → (auth)
    (auth)/_layout.tsx                   Stack, headerShown false, anchor 'login'
    (auth)/login.tsx       [/login]      placeholder (brand + "Sign in" heading + "Create an account")
    (auth)/register.tsx    [/register]   placeholder ("Create account" heading + "Back to sign in")
    (app)/_layout.tsx                    Stack, anchor '(tabs)'; (tabs) headerShown false;
                                           discovery/[id]: title "Details", headerTransparent false, minimal back button
    (app)/(tabs)/_layout.tsx             expo-router JS Tabs: Home (home), Favourites (heart), Profile (user)
    (app)/(tabs)/index.tsx [/]           Home placeholder (T03/T05 hero moved here; tab header hidden)
    (app)/(tabs)/favourites.tsx [/favourites]  placeholder EmptyState
    (app)/(tabs)/profile.tsx    [/profile]     placeholder EmptyState
    (app)/discovery/[id].tsx [/discovery/:id]  placeholder showing "Item ID: {id}"
    ```
    `src/app/index.tsx` (the T03 placeholder) was deleted and its content moved to `(app)/(tabs)/index.tsx`.
  - **Guards:** no `redirectTo` is needed because exactly one group is available at a time. Expo Router falls back to the first available group (verified by tests in both directions, including the guard flipping at runtime).
  - **Tabs:**
    - Icons via the shared `Icon` (focused → `primary`, otherwise `textMuted`), with matching `tabBarActiveTintColor`/`tabBarInactiveTintColor`.
    - Tab bar/header background from the navigation theme (`card` = surface); `tabBarStyle.borderTopColor = border`; `tabBarItemStyle.minHeight = TouchTarget`.
    - Home hides its tab header (it has its own hero); Favourites/Profile show the default tab header.
  - **Safe areas (no double insets):**
    - Home: `edges={['top','left','right']}` (no header; the tab bar handles bottom)
    - Favourites/Profile: `['left','right']` (header + tab bar)
    - Details: `['left','right','bottom']` (stack header, no tab bar)
    - Login/Register: all edges (no header/tab bar)
  - **Auth slice (`src/features/auth/auth-slice.ts`, `types.ts`):**
    - State `{ status: 'restoring' | 'signedOut' | 'signedIn', user: AuthUser | null }`. **Initial status is `signedOut`** because there's no session restoration yet; T15 switches the initial state to `restoring`.
    - Actions `signedIn(AuthUser)` and `signedOut()`. Selectors `selectAuthStatus`, `selectIsSignedIn`, `selectCurrentUser`.
    - `AuthUser` = `{ id, username, firstName, lastName, email, image }`: profile only, **no tokens/passwords**. No API calls and no persistence.
    - Added to `rootReducer` as `auth`.
  - **Typed routes:**
    - `.expo/types/router.d.ts` is generated by the dev server and was stale (it still described the T03 `/` route), which made route types too loose. It was regenerated by briefly running `CI=1 npx expo start --port 8097` (stopped afterwards).
    - With current types, a temporary file showed `router.push('/nope')` → TS2345, wrong params for `/discovery/[id]` → TS2322, and `id` from `useLocalSearchParams<'/discovery/[id]'>()` typed as `string`. The valid `{ pathname: '/discovery/[id]', params: { id } }` compiled. The file was deleted.
    - `.expo/` is gitignored, so a fresh clone gets loose route types until `npx expo start` runs once.
  - **Tests (13 new; 88 total):**
    - `src/features/auth/__tests__/auth-slice-test.ts` (5): initial state; `signedIn`; `signedOut`; user state contains only profile keys; selectors via `setupStore()`.
    - `src/__tests__/navigation-test.tsx` (8): `renderRouter('./src/app')` renders the **real route files**, root layout, Provider and guards, with auth driven through the real store.
      - Signed out: lands on `/login`, no tabs; deep link `/discovery/news-1` → `/login`; Login ↔ Register navigation.
      - Signed in: lands on `/` with Home/Favourites/Profile tab buttons; tab switching (`/favourites`, `/profile`); `/login` deep link → `/`; `/discovery/news-1` shows "Item ID: news-1", segments `['(app)','discovery','[id]']`, Home anchored underneath.
      - Dispatching `signedOut()` while in the app returns to `/login`.
    - `store-test.ts` updated: the expected root keys are now `['api','auth']` and it also asserts the initial auth state (stricter, not weaker).
  - **Jest discovery:** jest-expo's `testMatch` only treats `*-test.ts(x)` files as tests **inside `__tests__/` folders**. A test first placed at `src/app-tests/navigation-test.tsx` was silently not collected; it was moved to `src/__tests__/`. Router tests must not live inside `src/app/` (Expo docs).
  - **Mutation check:** setting the `(app)` guard to `true` made 4 navigation tests fail. `_layout.tsx` was restored byte-identical (`cmp`).
  - **Files created:** `src/features/auth/types.ts`, `src/features/auth/auth-slice.ts`, `src/features/auth/__tests__/auth-slice-test.ts`, `src/app/(auth)/_layout.tsx`, `(auth)/login.tsx`, `(auth)/register.tsx`, `src/app/(app)/_layout.tsx`, `(app)/(tabs)/_layout.tsx`, `(app)/(tabs)/index.tsx`, `(app)/(tabs)/favourites.tsx`, `(app)/(tabs)/profile.tsx`, `(app)/discovery/[id].tsx`, `src/__tests__/navigation-test.tsx`.
  - **Modified:** `src/app/_layout.tsx`, `src/store/index.ts`, `src/store/__tests__/store-test.ts`, `CLAUDE.md`, `README.md`, `IMPLEMENTATION_PLAN.md`. **Deleted:** `src/app/index.tsx`. **Dependencies:** none.
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → exit 0, 13 suites, **88/88 passed**, in two consecutive runs. The first cold navigation run took ~33 s (Babel transforming React Navigation); warm runs take ~3 s.
    - `npm run lint` → exit 0
    - `npm run typecheck` → exit 0 (with regenerated route types)
    - `npx expo export --platform android` → exit 0 (3.2 MB)
    - `npx expo-doctor` → 20/20
    - No colour literals in `src/app` or `src/features`
  - **How the signed-in path was checked:** by the router tests (real routes + real store), plus the optional manual step below. No dev-only toggle exists in the code.
  - **Manual verification (Expo Go):** run `npx expo start --clear`.
    1. The app opens on **Login**: star, "Orbitly", tagline, "Sign in" heading, "The sign-in form is coming soon.", and a "Create an account" button. There is no tab bar.
    2. Tap **Create an account** → the "Create account" screen.
    3. Tap **Back to sign in** (or use Android back) → Login.
    - **Optional signed-in check (local only, revert before committing):** in `src/features/auth/auth-slice.ts` temporarily change `status: 'signedOut'` to `status: 'signedIn'` and reload. Expect the Home screen with a bottom tab bar (Home, Favourites, Profile; the active tab is violet). Favourites and Profile show a header and a placeholder message. Then revert the change.
    - The Details route has no on-screen entry point until T24 (news cards); it is covered by tests.
  - **Next task:** T10 (auth form validation). Its prerequisite (T02) is COMPLETED.

---

# Phase 2 — Authentication

## T10 — Auth form validation
- **Status:** COMPLETED (2026-12-13)
- **Objective:** Pure validation functions for login and registration forms.
- **Why:** Required input validation; easiest meaningful unit tests.
- **Prerequisites:** T02
- **Scope:** `features/auth/validation.ts`: `validateLogin({username, password})`, `validateRegistration({firstName, lastName, username, email, password, confirmPassword})` returning per-field error maps. Rules: required fields, trimmed username length 3–30, email format, password ≥ 8 chars (login only checks non-empty because DummyJSON demo passwords are short, e.g. `emilyspass` is 10 — confirm), confirm matches. Unit tests covering valid + each failure.
- **Expected files:** `src/features/auth/validation.ts`, `src/features/auth/__tests__/validation-test.ts`.
- **Acceptance criteria:** ≥6 test cases pass; standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** Not applicable (pure logic) — verified by tests.
- **Expected outcome:** Meaningful test #1 (validation).
- **Outcome:**
  - **Data check (corrects the plan's assumption):** a live `GET https://dummyjson.com/users?limit=0&select=username,password` returned 208 users with usernames of 4–12 characters and passwords of **8–16** characters. No demo password is shorter than 8, contrary to the note above. The design is unchanged: Login checks only that the password is non-empty, so any existing account's password is accepted. The 3–30 username rule accepts every DummyJSON username.
  - **`src/features/auth/validation.ts`** (pure: no React/Redux/network/storage/logging; inputs never mutated):
    - Types: `LoginValues`, `RegistrationValues`, `FieldErrors<Values> = Partial<Record<keyof Values, string>>`, `LoginErrors`, `RegistrationErrors`.
    - `validateLogin(values: LoginValues): LoginErrors` — `username` required + trimmed length 3–30; `password` required (non-blank) and **no minimum length**.
    - `validateRegistration(values: RegistrationValues): RegistrationErrors`:
      - `firstName` and `lastName` required (whitespace-only = missing)
      - `username` as on Login
      - `email` required, then trimmed and checked against the simple pattern `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`
      - `password` required, then ≥ 8 characters on the **exact (untrimmed) value**
      - `confirmPassword` required, then exact equality with `password`
    - `hasErrors(errors)` helper; constants `USERNAME_MIN_LENGTH = 3`, `USERNAME_MAX_LENGTH = 30`, `PASSWORD_MIN_LENGTH = 8`; shared `ValidationMessages` (identical wording for shared rules; never contain field values).
    - At most one message per field: "required" is reported before format/length/match.
    - A whitespace-only password counts as "not entered" (it is not trimmed for the length or match checks).
  - **Tests:** `src/features/auth/__tests__/validation-test.ts`, **33 tests** (with `it.each` expansions):
    - Login: valid; missing username; missing password; whitespace-only; all errors at once; < 3 / > 30 after trimming; boundaries 3 and 30 with spaces; short non-empty password accepted.
    - Registration: valid; each of the 5 fields required (it.each); confirmation required; whitespace-only for all six fields; 6 invalid emails (it.each); valid email with spaces; password < 8; 8-character password accepted; password not trimmed before the length check; confirmation mismatch (including a whitespace difference); username < 3 / > 30 after trimming; shared messages match Login.
    - Purity: frozen inputs are unchanged after validation; error messages never contain the password values.
    - `hasErrors`.
  - **Mutation checks:**
    - trimming the password before its length check → 1 test failed
    - checking the username length without trimming → 3 tests failed
    - The file was restored byte-identical (`cmp`).
  - **Files created:** `src/features/auth/validation.ts`, `src/features/auth/__tests__/validation-test.ts`. **Modified:** `IMPLEMENTATION_PLAN.md`, `CLAUDE.md`, `README.md`. **Deleted:** none. **Dependencies:** none (no form/validation library).
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → exit 0, 14 suites, **121/121 passed** (88 previous + 33 new)
    - `npm run lint` → exit 0
    - `npm run typecheck` → exit 0
    - A grep of `validation.ts` for `console.`, `fetch(`, storage, React and react-redux → none
  - **Manual verification:** not applicable. These are pure functions not yet used by any screen (UI integration in T13/T14), so there is nothing to see in Expo Go.
  - **Next task:** T11 (secure session storage service). Its prerequisite (T08) is COMPLETED.

## T11 — Secure session storage service
- **Status:** COMPLETED (2026-12-13)
- **Objective:** Store/load/clear the session in Keychain/Keystore.
- **Why:** Mandatory secure token storage.
- **Prerequisites:** T08
- **Scope:** `npx expo install expo-secure-store`. `services/storage/secure-storage.ts` thin wrapper; `features/auth/session-storage.ts`: `saveSession(session)`, `loadSession(): Session | null` (validates JSON shape; corrupt → delete + null), `clearSession()`. Session = `{ accessToken, refreshToken, user: AuthUser }`. Unit tests with SecureStore mocked.
- **Technical considerations:** SecureStore isn't supported on web (fine — mobile only). Handle native errors (e.g. size) gracefully. Never AsyncStorage.
- **Acceptance criteria:** Tests cover save/load round-trip, corrupt data, clear; standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** Not yet user-visible — verified by tests.
- **Expected outcome:** Secure persistence ready.
- **Outcome:**
  - **Dependency:** `npx expo install expo-secure-store` → `expo-secure-store` ~58.0.4 in `dependencies`. Lockfile vs HEAD: only `expo-secure-store@58.0.4` added; 0 removed/changed.
  - **SDK 58 docs (securestore page):**
    - API: `getItemAsync` (resolves `null` when missing, rejects on error), `setItemAsync` (rejects if the value can't be stored), `deleteItemAsync` (rejects if it can't be deleted).
    - Keys: `[A-Za-z0-9._-]`. Size: "Expo does not enforce a limit" ("some iOS releases refused values above roughly 2048 bytes").
    - Included in Expo Go; no web support.
    - No official Jest mock is documented.
  - **Config plugin kept (deliberately):** `npx expo install` added `"expo-secure-store"` to `app.json` `plugins`.
    - Unlike the T05 icon plugin, this one is needed. The docs say Android Auto Backup "has to be configured to exclude `expo-secure-store` shared preferences entries, as it's impossible to decrypt them after restoring the backup", and the plugin does this by default (`configureAndroidBackup: true`).
    - `npx expo config --type introspect` confirms `android:fullBackupContent=@xml/secure_store_backup_rules` and `android:dataExtractionRules=@xml/secure_store_data_extraction_rules`.
    - It also sets the default iOS `NSFaceIDUsageDescription`, which is unused (no biometrics) and harmless.
    - Native builds only; it has no effect in Expo Go.
  - **`src/services/storage/secure-storage.ts`:** `getSecureItem(key): Promise<string | null>`, `setSecureItem(key, value)`, `deleteSecureItem(key)`, wrapping `expo-secure-store`'s async API.
    - Native failures are re-thrown as `SecureStorageError` (`operation: 'get' | 'set' | 'delete'`, `key`, `cause`).
    - Messages contain only the operation and key, never values.
    - This is the only app file that imports `expo-secure-store`.
  - **`src/features/auth/types.ts`:** added `Session = { accessToken: string; refreshToken: string; user: AuthUser }`, reusing `AuthUser`.
  - **`src/features/auth/session-storage.ts`:** `SESSION_STORAGE_KEY = 'orbitly.session'`; `saveSession(session)`, `loadSession(): Promise<Session | null>`, `clearSession()`.
    - `saveSession` writes only the known fields: an explicit `{ accessToken, refreshToken, user: { id, username, firstName, lastName, email, image } }`, so extra runtime properties such as a `password` are dropped.
    - `loadSession` parses and runtime-validates the stored value:
      - both tokens must be non-empty strings
      - `user.id` must be an integer
      - `username` must be a non-empty string
      - `firstName`, `lastName`, `email` and `image` must be strings (DummyJSON's simulated registration returns `image: ""`)
      - It returns a freshly built object with only the known fields.
    - Error contract:
      - nothing stored → `null`
      - malformed JSON or invalid shape → entry deleted, then `null`
      - **SecureStore read/write/delete failure → rejects with `SecureStorageError`**, never a silent `null` or false success, so T15 won't treat "storage unavailable" as "signed out"
      - A failure while deleting a corrupt entry also rejects.
    - Nothing is logged.
    - Typical size is well under 2 KB (two JWTs of ~250–400 characters plus a small profile). T12 must still surface `setSecureItem` failures to the user.
  - **Tests:** `src/features/auth/__tests__/session-storage-test.ts`, **27 tests**, using an explicit in-memory `jest.mock('expo-secure-store')` with `jest.fn` per operation to simulate failures:
    - save writes the serialized session under `orbitly.session` (key matches the SecureStore rule)
    - password/extra fields are not stored
    - a set failure rejects and nothing is stored
    - round-trip load
    - missing → `null` without a delete
    - malformed JSON deleted → `null`
    - 4 invalid shapes deleted → `null`
    - 4 token cases (missing/empty/non-string)
    - 7 user-field cases
    - extra stored fields stripped on load
    - a get failure rejects with `SecureStorageError {operation:'get'}` and leaves the session intact
    - a failing corrupt-entry delete rejects
    - clear deletes the key; a clear failure rejects and the session remains
    - error messages contain no token values
    - `console.log/info/warn/error/debug` are spied in every test and asserted **never called**
  - **Removed during the task:** a source-scanning test that used Node's `fs`/`path`. It broke `typecheck` (no `@types/node`; TS 6 `types: ["jest"]`). Adding `@types/node` just for it wasn't justified, so the "no AsyncStorage/MMKV/Redux/console" check was done as a verification grep instead: none found.
  - **Mutation checks:**
    - making `loadSession` swallow read errors as `null` → 1 test failed
    - skipping deletion of corrupt data → 18 tests failed
    - The file was restored byte-identical (`cmp`).
  - **Files created:** `src/services/storage/secure-storage.ts`, `src/features/auth/session-storage.ts`, `src/features/auth/__tests__/session-storage-test.ts`. **Modified:** `src/features/auth/types.ts` (Session), `package.json`, `package-lock.json`, `app.json` (secure-store plugin), `CLAUDE.md`, `README.md`, `IMPLEMENTATION_PLAN.md`. **Deleted:** none.
  - **Not changed (by design):** auth slice, root layout/splash, navigation, Redux. There is no login/restore/refresh/logout yet.
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → exit 0, 15 suites, **148/148 passed** (121 previous + 27 new)
    - `npm run lint` → exit 0
    - `npm run typecheck` → exit 0
    - `npx expo-doctor` → 20/20
    - Android export was not run: no route imports the new modules yet, so the bundle is unaffected.
  - **Manual verification:** not applicable. Nothing calls these functions yet, and real Keychain/Keystore behaviour can only be observed once login (T13) saves a session and restoration (T15) reads it back after an app restart.
  - **Next task:** T12 (DummyJSON auth API endpoints). Prerequisites T08 and T10 are COMPLETED.

## T12 — DummyJSON auth API endpoints
- **Status:** COMPLETED (2026-12-13)
- **Objective:** RTK Query endpoints `login`, `registerUser` (`POST /users/add`), `getCurrentUser` (`GET /auth/me`).
- **Why:** Auth must use DummyJSON.
- **Prerequisites:** T08, T10
- **Scope:** `features/auth/api/auth-api.ts` (injected endpoints), DTO types from verified responses, type guards, mapping to `AuthUser`/`Session`. Errors mapped to user messages (`Invalid credentials` → "Incorrect username or password"). Tests for DTO→model mapping and guard rejection of malformed responses.
- **Technical considerations:** Re-verify endpoints with `curl` before coding (`/auth/login` vs `/user/login` both appear in DummyJSON docs — use `/auth/*`). Set `expiresInMins` explicitly (e.g. 60). Don't keep the `/users/add` response (contains password).
- **Acceptance criteria:** Endpoints typed; tests pass; standard checks pass.
- **Checks:** standard checks; optional live `curl` evidence in report.
- **Manual verification:** Not yet user-visible.
- **Expected outcome:** Auth API layer.
- **Outcome:**
  - **Live contract check (curl, 2026-12-13):**
    - `POST /auth/login` → keys `accessToken, email, firstName, gender, id, image, lastName, refreshToken, username`; a wrong password → **HTTP 400** `{"message":"Invalid credentials"}`.
    - `GET /auth/me` (Bearer) → the **full user record (28 fields) including `password`**; an invalid token → **HTTP 401**.
    - `/users/add` was verified in T00/T10 (simulated, echoes the password, new user can't log in).
  - **Discrepancies between the prompt and the plan, and how they were resolved:**
    - (1) **Refresh is not part of T12 in the plan** (token refresh belongs to T17), so no refresh endpoint was added (no scope expansion). T17 should add `refreshSession` using the same private-`queryFn` pattern as login.
    - (2) The plan names the registration endpoint `registerUser`, so its hook is `useRegisterUserMutation` (the prompt's example was `useRegisterMutation`).
    - (3) **`getCurrentUser` is a mutation, not a query.** RTK Query source (`buildSlice.ts`) shows query substates store `originalArgs` and a serialized-args cache key, while mutation substates store only `requestId/status/endpointName/timestamps/data/error`. A query taking the access token would therefore put the token in Redux. `GET /auth/me` is still sent; the hook is `useGetCurrentUserMutation`.
  - **`src/features/auth/api/auth-api.ts`** (`baseApi.injectEndpoints`; local `DUMMYJSON_BASE_URL = 'https://dummyjson.com'` until T18; absolute URLs per D11):
    - `login` — mutation `<AuthUser, LoginRequest>`, `POST https://dummyjson.com/auth/login`, body `{ username, password, expiresInMins }`.
      - `expiresInMins` defaults to `SESSION_EXPIRES_IN_MINS = 60`.
      - The password is sent exactly as given.
      - The private `requestLoginSession()` validates the flat response into a `Session` with `parseSession(..., { flat: true })`; the `queryFn` returns only `session.user`.
      - **T13 extension point:** call `saveSession(result.session)` inside the `queryFn` before returning (commented), so the tokens go straight to SecureStore and never into Redux.
    - `registerUser` — mutation `<AuthUser, RegisterUserRequest>` (`RegisterUserRequest = Omit<RegistrationValues, 'confirmPassword'>`), `POST https://dummyjson.com/users/add`, body `{ firstName, lastName, username, email, password }`.
      - It returns a rebuilt `AuthUser` (echoed password and defaults dropped).
      - No session is created; the simulation is documented in code.
    - `getCurrentUser` — mutation `<AuthUser, string /* accessToken */>`, `GET https://dummyjson.com/auth/me` with `Authorization: Bearer <token>` (header only, never the URL). It returns a rebuilt `AuthUser`.
    - **Errors:** every endpoint uses a `queryFn` and replaces the raw RTK error with a safe `FetchBaseQueryError`, so server bodies (which may echo credentials) never reach state:
      - HTTP status → `{ status, data: { message } }`
      - `FETCH_ERROR` / `TIMEOUT_ERROR` keep their status with a safe `error` message
      - parse/other errors → `{ status: 'CUSTOM_ERROR', error: 'Unexpected response…' }`
      - Messages (`AuthErrorMessages`): login 400/401 → "Incorrect username or password."; `/auth/me` 401/403 → "Your session has expired…"; registration 4xx/5xx → rejected/unavailable.
    - Exported hooks: `useLoginMutation`, `useRegisterUserMutation`, `useGetCurrentUserMutation`. Nothing logs.
  - **`src/features/auth/auth-parsers.ts` (new, shared):** `parseAuthUser(unknown)` and `parseSession(unknown, { flat? })`, plus `isRecord` and `isNonEmptyString`.
    - They were extracted from T11's private helpers in `session-storage.ts` (now imported there) to avoid duplicating the runtime validation.
    - T11's 27 tests still pass unchanged.
  - **Tests:** `src/features/auth/api/__tests__/auth-api-test.ts`, **25 tests**, with `fetch` stubbed and fixtures mirroring the live responses. `console.*` is asserted never called; the store is reset and one tick awaited after each test.
    - Login:
      - POST URL/headers/body with the untrimmed password and `expiresInMins: 60`
      - result is exactly the `AuthUser` keys
      - **Redux state (`JSON.stringify(getState())`) contains neither token, the password nor `gender`**
      - 400 → invalid-credentials message; 500 → generic message without the body
      - 6 incomplete-response cases → invalid-response error
      - a non-JSON body containing the token → invalid-response error with the raw text dropped
      - network failure → `FETCH_ERROR` safe message
    - Register: POST URL/body; safe `AuthUser` with `image: ""`; state has no password or extra fields; invalid response; 400/503 safe messages with the password-echoing body dropped.
    - Current user:
      - GET URL with the token only in the Bearer header
      - full record → `AuthUser` (password dropped)
      - **state contains neither the token argument nor the password, and `api.queries` is empty**
      - 401/500 messages; missing fields → invalid response
    - Design: all three endpoints exist as mutations.
  - **Mutation checks:**
    - returning the full session from `login` → 2 tests failed
    - passing raw HTTP error bodies through → 6 tests failed
    - The file was restored byte-identical (`cmp`).
  - **Residual note:** RTK still puts mutation arguments in the dispatched action's `meta.arg` (not in state), so a logging middleware or Redux DevTools in development could display a password or token. Never add a logging middleware.
  - **Files created:** `src/features/auth/api/auth-api.ts`, `src/features/auth/api/__tests__/auth-api-test.ts`, `src/features/auth/auth-parsers.ts`. **Modified:** `src/features/auth/session-storage.ts` (uses the shared parsers), `CLAUDE.md`, `README.md`, `IMPLEMENTATION_PLAN.md`. **Deleted:** none. **Dependencies:** none.
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → exit 0, 16 suites, **173/173 passed** (148 previous + 25 new)
    - `npm run lint` → exit 0
    - `npm run typecheck` → exit 0
    - `npx expo-doctor` → 20/20
    - A grep for `console.`, AsyncStorage, MMKV and SecureStore in the new files → none (only the T13 extension-point comment mentions `saveSession`); no AsyncStorage/MMKV anywhere in `src` or `package.json`
  - **Manual verification:** not applicable. No screen uses the hooks yet (T13/T14).
  - **Next task:** T13 (Login screen and sign-in flow). Prerequisites T09, T11 and T12 are COMPLETED.

## T13 — Login screen and sign-in flow
- **Status:** COMPLETED (2026-12-13) — automated checks pass; manual Expo Go verification by the user pending
- **Objective:** Working Login screen → validated → DummyJSON login → session saved → Home.
- **Prerequisites:** T09, T11, T12
- **Scope:** In the `auth-api.ts` `login` `queryFn`, call `saveSession(result.session)` at the marked extension point. If it throws `SecureStorageError`, return a safe error and don't sign in, so tokens never reach Redux. Then build `(auth)/login.tsx` + `features/auth/components/login-form.tsx`; inline errors; loading state on button; API error banner; `signedIn` action stores user and calls `saveSession`; demo-credentials hint (`emilys` / `emilyspass`); link to Register; keyboard handling (`KeyboardAvoidingView`/scroll).
- **Acceptance criteria:** Valid demo login lands on Home tabs; wrong password shows a friendly error; empty fields show validation errors; password never stored; standard checks pass.
- **Checks:** standard checks; RNTL test for "shows validation errors on empty submit" if feasible.
- **Manual verification:** Log in with `emilys`/`emilyspass` → Home. Try a wrong password → error message. Submit empty → field errors.
- **Expected outcome:** First end-to-end user flow.
- **Outcome:**
  - **Sign-in sequence (as implemented):**
    1. `LoginForm` local state holds `username`/`password`.
    2. Submit → `validateLogin` (T10). On errors, show them inline on the `TextField`s and stop (no API call, no banner).
    3. `login({ username: username.trim(), password }).unwrap()`. The password is sent exactly as typed.
    4. Inside the `login` `queryFn` (`auth-api.ts`): `POST /auth/login` → `parseSession(flat)` → **`await saveSession(session)`**.
       - If the save throws (`SecureStorageError`), the mutation fails with `{ status: 'CUSTOM_ERROR', error: AuthErrorMessages.sessionNotSaved }`.
       - Only after a successful save does it return `{ data: session.user }`. Tokens never leave the `queryFn`.
    5. The component receives the `AuthUser` and dispatches `signedIn(user)`. The root `Stack.Protected` guard switches to `(app)/(tabs)` automatically (no `router` call, no params).
    6. `finally` → `setPassword('')` after every attempt (success or failure). Any error → `FormErrorBanner` with `getAuthErrorMessage(error)` (safe text only).
  - **`auth-api.ts` changes:** `saveSession` integration at the T12 extension point; `AuthErrorMessages.sessionNotSaved`; exported `getAuthErrorMessage(error, fallback)`, which reads only the safe `data.message` / `error` produced by `toSafeError`.
  - **`src/features/auth/components/login-form.tsx` (new):**
    - Demo-account `Card` hint (`emilys` / `emilyspass`; never pre-filled or stored).
    - Username `TextField`: `autoCapitalize="none"`, `autoComplete="username"`.
    - Password `TextField`: `secure` (hidden by default, show/hide toggle), `autoComplete="current-password"`, return key submits.
    - Editing a field clears that field's error and the API banner.
    - While loading, the fields are read-only and the `Button` shows `loading`, so it's busy and disabled (no duplicate submits; the handler also returns early when `isLoading`).
    - The press handler is `() => void onSubmit()`, see the testing note below.
  - **`src/features/auth/components/form-error-banner.tsx` (new):** a `role="alert"` banner (`alert-circle` icon, `danger` text on `surface`, 6.24:1), reusable by T14.
  - **`src/app/(auth)/login.tsx`:** brand header + "Sign in" heading + `LoginForm` + "New to Orbitly?" / "Create an account" (`router.push('/register')`, no params). It uses `<Screen scrollable avoidKeyboard>`.
  - **Keyboard:** new optional `Screen` prop `avoidKeyboard` wraps the content in `KeyboardAvoidingView behavior="padding"` (Expo SDK 58 keyboard guide: set a behaviour on both platforms because Android is edge-to-edge and the window no longer resizes; `padding` usually works best). There is no `keyboardVerticalOffset` (Login has no header). It is combined with the existing ScrollView (`keyboardShouldPersistTaps="handled"`), so there are no nested scroll views. `react-native-keyboard-controller` (Expo's richer option) needs a development build, so it wasn't used. Default is `false`; existing screens are unchanged.
  - **DevTools finding and mitigation:**
    - **Redux state:** contains no password or token (T12 tests + new tests).
    - **Dispatched actions:** a real login dispatch was recorded in a test. The pending/fulfilled thunk actions **do contain the password in `meta.arg.originalArgs`**.
    - **DevTools/logging visibility:** RTK's `configureStore` only connects to DevTools if a Redux DevTools extension is attached (none is installed in Orbitly), and there's no logging middleware.
    - **Mitigation:** `devTools: { actionSanitizer: redactSensitiveActionArgs }` (`src/store/devtools.ts`) returns a copy with `meta.arg.originalArgs = '[redacted]'` for the endpoints in `SENSITIVE_ENDPOINTS` (`login`, `registerUser`, `getCurrentUser`). Reducers and middleware still receive the original action; other actions pass through unchanged (same object).
    - **Remaining limitation:** any custom middleware added in future would see the raw action. Never add logging middleware.
  - **Testing notes (new conventions):**
    - (a) RNTL 14's `fireEvent.press` awaits the handler's returned promise. Awaiting a press whose async handler waits on a held network response hangs, and overlapping `act()` scopes caused "not wrapped in act" warnings that leaked into later tests. Fix: async submit handlers are wrapped as `() => void onSubmit()`, and tests fire the press then `waitFor`/`findBy*` the outcome. The `console` "never called" checks also catch act warnings.
    - (b) `renderRouter` calls `jest.useFakeTimers()`, so `afterEach` in router tests must not await a real `setTimeout`. Use `jest.clearAllTimers()`.
    - (c) Shared test helper `src/test-utils/secure-store-mock.ts` (`createSecureStoreMock`, `resetSecureStoreMock`), used via `jest.mock('expo-secure-store', () => jest.requireActual<…>('@/test-utils/secure-store-mock').createSecureStoreMock())`. App code never imports it.
  - **Tests (29 new; 202 total):**
    - `auth-api-test.ts` +9 (explicit SecureStore mock added; existing expectations unchanged):
      - the mutation stays pending until the SecureStore save resolves, then stores `{ accessToken, refreshToken, user }` under `orbitly.session`
      - no password/`gender` in SecureStore
      - a save failure → `sessionNotSaved` error, no data, no tokens in state, nothing stored
      - rejected credentials → no SecureStore write
      - `getAuthErrorMessage` (5 cases)
    - `features/auth/components/__tests__/login-form-test.tsx` (11):
      - **empty submit shows both inline errors with no API call and no banner**
      - username length error
      - editing clears that field's error
      - demo hint shown, fields not pre-filled, password secure
      - success: exact body (username trimmed, `' emilyspass '` untouched), SecureStore write **before** `signedIn` (`invocationCallOrder`), `signedIn(user)` dispatched, state `signedIn`
      - no tokens/password in Redux or SecureStore extras; password field cleared
      - loading: busy + disabled + read-only fields, a second press is ignored, exactly 1 request
      - wrong credentials: friendly banner, signed out, no `signedIn`, password cleared, username kept, no SecureStore write
      - network error message
      - **SecureStore failure: `sessionNotSaved` banner, no "Keychain" text, no `signedIn`, signed out, no token in state**
      - editing clears the banner
      - All with `console.*` never called.
    - `src/__tests__/login-flow-test.tsx` (2, `renderRouter('./src/app')` with the real store/API/session storage): demo sign-in → `/` with Home/Favourites/Profile tabs, no search params, user in state, session stored; wrong password → stays on `/login` with the friendly message, signed out, password cleared.
    - `src/store/__tests__/devtools-test.ts` (5): real recorded login actions contain the password while state doesn't (finding); the sanitizer removes the password/token from every real action and keeps `type`; the original action isn't mutated; unrelated actions are returned unchanged; `SENSITIVE_ENDPOINTS` covers all auth endpoints.
    - `screen-test.tsx` +2: `avoidKeyboard` wraps the ScrollView in a flex-1 KeyboardAvoidingView; there is no wrapper by default.
  - **Mutation checks** (files restored byte-identical with `cmp`):
    - skipping `saveSession` → 7 tests failed
    - returning the user despite a failed save → 2 failed
    - not clearing the password → 7 failed
  - **Files created:** `src/features/auth/components/login-form.tsx`, `src/features/auth/components/form-error-banner.tsx`, `src/features/auth/components/__tests__/login-form-test.tsx`, `src/store/devtools.ts`, `src/store/__tests__/devtools-test.ts`, `src/__tests__/login-flow-test.tsx`, `src/test-utils/secure-store-mock.ts`.
  - **Modified:** `src/app/(auth)/login.tsx`, `src/features/auth/api/auth-api.ts`, `src/features/auth/api/__tests__/auth-api-test.ts`, `src/components/ui/screen.tsx` (`avoidKeyboard`), `src/components/ui/__tests__/screen-test.tsx`, `src/store/index.ts` (devTools sanitizer), `AI_USAGE.md` (correction #1 + log), `CLAUDE.md`, `README.md`, `IMPLEMENTATION_PLAN.md`. **Deleted:** none. **Dependencies:** none.
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → exit 0, 19 suites, **202/202 passed**, in two consecutive runs
    - `npm run lint` → exit 0
    - `npm run typecheck` → exit 0
    - `npx expo export --platform android` → exit 0 (3.2 MB)
    - `npx expo-doctor` → 20/20
    - Greps: no `console.*` in app code; no AsyncStorage/MMKV; `src/test-utils` not imported by app code
  - **Not verified by Claude:** the real sign-in in Expo Go (network + device Keychain/Keystore) and the keyboard layout on devices. The user must run the manual steps below.
  - **Manual verification (Expo Go):** see the T13 completion report: empty submit, wrong password, demo login → tabs, password cleared, keyboard layout.
  - **Next task:** T14 (Registration screen). Its prerequisite (T13) is COMPLETED. T14 can reuse `FormErrorBanner`, `getAuthErrorMessage`, `<Screen scrollable avoidKeyboard>` and the `() => void onSubmit()` + `waitFor` test pattern.

## T14 — Registration screen (simulated DummyJSON registration)
- **Status:** COMPLETED (2026-12-13) — automated checks pass; manual Expo Go verification by the user pending
- **Objective:** Registration form → `POST /users/add` → success notice → Login pre-filled (Decision D5).
- **Prerequisites:** T13
- **Scope:** `(auth)/register.tsx` + `register-form.tsx`; validation; on success navigate to Login with `username` param and an info message explaining DummyJSON doesn't persist accounts; error handling.
- **Technical considerations:** If the user chooses a different D5 option, implement that instead and update docs.
- **Acceptance criteria:** Valid form → simulated success → Login with message; invalid → field errors; standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** Register a new user → see success → land on Login with username filled and notice shown.
- **Expected outcome:** Registration requirement met honestly.
- **Outcome:**
  - **D5 approved by the user** (2026-12-13) and implemented as specified: validate → `registerUser` (`POST /users/add`, simulated) → return to Login with the username pre-filled and a notice that DummyJSON doesn't save accounts → no automatic sign-in, no session, no stored credentials.
  - **`src/features/auth/components/register-form.tsx` (new):**
    - Fields (all via `TextField`): First name, Last name, Username, Email (`keyboardType="email-address"`), Password and Confirm password (`secure`, hidden by default with the show/hide toggle).
    - Autofill hints: `given-name`, `family-name`, `username-new`, `email`, `new-password`.
    - `validateRegistration` (T10) gives inline errors; editing a field clears its error and the API banner.
    - Valid → `useRegisterUserMutation` (T12; arg `RegisterUserRequest` = `{ firstName, lastName, username, email, password }`, result safe `AuthUser`) with trimmed names/username/email and the **untrimmed password**.
    - Success → `onRegistered(username)` (username only). Error → `FormErrorBanner` with `getAuthErrorMessage(error, registrationRejected)`.
    - `finally` clears `password` and `confirmPassword` after every attempt.
    - Loading: `Button` busy/disabled, fields read-only, early return when `isLoading`; the handler is `() => void onSubmit()` (T13 pattern).
    - The form never navigates, dispatches `signedIn` or calls `saveSession`.
  - **`src/app/(auth)/register.tsx`:**
    - Header "Create account" with an upfront honesty note ("Registration is simulated… DummyJSON doesn't save new accounts").
    - `<Screen scrollable avoidKeyboard>`, `RegisterForm` and "Already have an account? / Back to sign in" (`router.back()`, or `replace('/login')` if there's no history).
    - `onRegistered` → `router.dismissTo({ pathname: '/login', params: { notice: 'registered', username } })`.
    - **Why `dismissTo`:** Expo Router docs say `navigate` pushes a new page and "does not go back to a page that is lower in the stack", whereas `dismissTo` pops back to the existing Login. The docs don't say whether the existing screen receives the new params, so this was verified by a router test (params received, `canGoBack()` false, so no duplicate Login).
  - **`src/features/auth/registration-notice.ts` (new):** `REGISTERED_NOTICE`, `RegistrationNoticeParams`, and `parseRegistrationNotice(params)`. Untrusted params (also possible via deep link) are accepted only if `notice === 'registered'` and `username` is a single string of trimmed length 3–30 (the T10 constants). Arrays, other values, and missing or oversized usernames → `null`.
  - **`src/app/(auth)/login.tsx`:**
    - Reads `useLocalSearchParams()` → `parseRegistrationNotice`.
    - If valid, shows `FormInfoBanner` ("Registration request sent" — "DummyJSON only simulates registration, so the account "<username>" was not saved and can't be used to sign in. Please sign in with the demo account below.") and passes `initialUsername` to `LoginForm`, which is keyed by username so a new registration resets the form.
    - "Create an account" now calls `router.setParams({ notice: undefined, username: undefined })` before `push('/register')`, so a stale notice can't reappear (verified by test).
  - **`src/features/auth/components/login-form.tsx`:** new optional `initialUsername` prop (username only). The sign-in logic is unchanged.
  - **`src/features/auth/components/form-error-banner.tsx`:** refactored to a shared internal banner. It now exports `FormErrorBanner` (unchanged API, `role="alert"`, danger) **and** `FormInfoBanner({ title, message })` (cyan `info` icon/outline, normal text colours, **no** alert role, so it doesn't look like an error).
  - **Security:**
    - Passwords never enter navigation params: the router test serialises the whole `getRouterState()` (contains the username, not the password) and `getPathnameWithParams()`.
    - The `/users/add` response (echoes the password) is reduced to `AuthUser` by T12, and the state is checked to contain no password.
    - SecureStore is never called and `signedIn` is never dispatched.
    - The DevTools sanitizer already covered `registerUser` (T13). A new test records **real** `registerUser` actions: the raw actions contain the password; the sanitized ones and the state don't.
  - **Tests (23 new; 225 total):**
    - `register-form-test.tsx` (8, with `console.*` never called):
      - renders all six fields (passwords hidden, email keyboard)
      - empty submit → all six required errors, no API call, no banner
      - invalid email + short password + mismatch errors
      - editing clears an error
      - exact request (trimmed fields, password `' analytical1 '` untouched)
      - success → `onRegistered('ada.lovelace')` only, no password in the callback, no `signedIn`, signed out, no SecureStore write, no password in state, passwords cleared
      - API 400 → friendly banner, no `onRegistered`, passwords cleared, username kept
      - loading: busy/disabled/read-only, second press ignored, 1 request
    - `src/__tests__/registration-flow-test.tsx` (5, real routes/store/API):
      - Login → Register → submit → back on `/login` with search params exactly `{ notice, username }`, no password anywhere in the navigation state, notice text, no alert, username pre-filled, password empty, `canGoBack()` false
      - no sign-in/session/password in state; correct request
      - API 503 → stays on `/register` with the friendly message and passwords cleared
      - leaving and returning to Login without registering → no stale notice, search params `{}`
      - deep link `/login?notice=hacked&username=…` → no notice, nothing pre-filled
    - `registration-notice-test.ts` (9): valid + 8 rejection cases.
    - `devtools-test.ts` +1: real `registerUser` actions redacted.
  - **Mutation checks** (all 4 files restored byte-identical with `cmp`):
    - leaking the password through `onRegistered` → 1 failed
    - not clearing the notice params → 2 failed
    - accepting any `notice` value → 3 failed
    - `router.push` instead of `dismissTo` → 1 failed (the `canGoBack` check)
  - **Typecheck finding:** `screen` from `expo-router/testing-library` is typed as RNTL's plain `Screen`. The router helpers (`getRouterState`, `getPathnameWithParams`, …) are typed on the **`renderRouter` result** (`RenderRouterResult`), so use that object. Calling them on `screen` works at runtime but fails `tsc`.
  - **Files created:** `src/features/auth/components/register-form.tsx`, `src/features/auth/registration-notice.ts`, `src/features/auth/components/__tests__/register-form-test.tsx`, `src/features/auth/__tests__/registration-notice-test.ts`, `src/__tests__/registration-flow-test.tsx`.
  - **Modified:** `src/app/(auth)/register.tsx`, `src/app/(auth)/login.tsx`, `src/features/auth/components/login-form.tsx`, `src/features/auth/components/form-error-banner.tsx`, `src/store/__tests__/devtools-test.ts`, `CLAUDE.md`, `README.md`, `IMPLEMENTATION_PLAN.md`. **Deleted:** none. **Dependencies:** none.
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → exit 0, 22 suites, **225/225 passed**, in two consecutive runs
    - `npm run lint` → exit 0
    - `npx tsc --noEmit` → exit 0 (it first failed with TS2339 on `screen.getRouterState`; fixed as above)
    - `npx expo export --platform android` → exit 0 (3.2 MB)
    - `npx expo-doctor` → 20/20
    - Greps: no `console.*` in app code; no AsyncStorage/MMKV
  - **Not verified by Claude:** the real `/users/add` call from Expo Go and the on-device layout/keyboard behaviour of the 6-field form. The user must run the manual steps.
  - **Limitation (by design):** a username registered here can't sign in; DummyJSON doesn't persist it, and the notice says so.
  - **Next task:** T15 (session restoration on launch). Its prerequisite (T13) is COMPLETED.
  - **Follow-up:** manual Expo Go testing found that the Register form's lower fields were unreachable. Fixed in **T14a** below.

## T14a — Fix Register form keyboard handling and scrolling (T14 follow-up)
- **Status:** COMPLETED (2026-12-13) — automated checks pass; **real-device keyboard verification pending** (the user must re-test in Expo Go)
- **Objective:** Make all six Register fields and the Create account button reachable, with and without the keyboard, without regressing Login.
- **Prerequisites:** T14
- **Problem reported (Expo Go, Android):** Confirm password and Create account couldn't be seen or reached; focusing a lower field left it under the keyboard; the screen didn't scroll up, so registration couldn't be completed.
- **Root cause (shared `Screen`, T07/T13):**
  - In `scrollable` mode, `Screen` passed `styles.content`, which contains **`flex: 1`**, into the ScrollView's **`contentContainerStyle`**.
  - In Yoga, `flex: 1` = `flexGrow: 1, flexShrink: 1, flexBasis: 0`, so the content container was sized to exactly the ScrollView's visible height. Taller content overflowed it, and the scrollable extent never exceeded the screen, so the lower fields were unreachable even without the keyboard.
  - Login's content fits on one screen, so it never showed the bug; Register's six fields don't.
  - With the keyboard open, `KeyboardAvoidingView` (`behavior="padding"`) shrinks the ScrollView. Android's native ScrollView normally keeps the focused input visible after such a resize, but a container that can't scroll leaves nowhere to go, so the focused field stayed under the keyboard.
  - **Checked and found correct:** RN 0.88's `KeyboardAvoidingView` computes overlap as `frame.y + frame.height − keyboard.screenY` from its layout relative to the `SafeAreaView`. On header-less auth screens the `SafeAreaView` starts at the screen top, so no `keyboardVerticalOffset` is needed. No second keyboard wrapper was added.
- **Fix:** `src/components/ui/screen.tsx`:
  - The scroll content container now uses its own `scrollContent` style: `flexGrow: 1`, `width: '100%'`, `maxWidth: MaxContentWidth`, `alignSelf: 'center'`, and **no `flex: 1`**.
  - The non-scrolling `View` keeps `content` (`flex: 1`).
  - Short content (Login) still fills the screen and stays vertically centred (`justifyContent: 'center'` via `contentStyle`); long content (Register) extends the scrollable area.
  - No new dependency (`react-native-keyboard-controller` needs a development build, and it isn't needed).
- **Test-reliability fixes found while verifying** (the first full run had flaky failures; reported and fixed rather than ignored):
  - (1) RTK's **development-only** `SerializableStateInvariantMiddleware` printed `console.warn("…took 37ms, which is more than the warning threshold of 32ms…")` under parallel-Jest CPU load, tripping the "nothing may log" assertions in auth tests.
    - Fixed in `src/store/index.ts`: `getDefaultMiddleware({ serializableCheck: { warnAfter: 128 }, immutableCheck: { warnAfter: 128 } })` (`DEV_CHECK_WARN_AFTER_MS`). The checks still run, there's no production effect, and it also avoids spurious LogBox warnings on slower phones in Expo Go.
    - This is the likely cause of T08's unidentified one-off failure.
  - (2) Heavy tests (first `ScrollView` render, full-router flows) occasionally exceeded Jest's **5 s default test timeout** under load. `package.json` `jest.testTimeout: 15000`. No assertion was changed or weakened.
- **Tests:**
  - `src/components/ui/__tests__/screen-test.tsx` +2: the scrollable content container has `flexGrow: 1` and **no** `flex`/`flexShrink`/`flexBasis` (`justifyContent` passes through); non-scrolling content keeps `flex: 1`.
  - `src/__tests__/auth-screen-layout-test.tsx` (new, 2; real routes via `renderRouter`):
    - **Register:** all six fields, Create account and Back to sign in are inside one RCTScrollView whose content container can grow (`flexGrow: 1`, no `flex`), with `keyboardShouldPersistTaps="handled"`, directly inside the KeyboardAvoidingView (flex-1 view with `paddingBottom: 0` while the keyboard is closed).
    - **Login:** same checks + `justifyContent: 'center'` retained (regression check).
  - **Proof the tests catch the bug:** with the T14 `screen.tsx` from `HEAD` temporarily restored (`git show HEAD:… > file`, read-only), 3 of these tests failed. The fix was restored byte-identical.
  - **Limitation (stated honestly):** Jest has no real keyboard, viewport resizing or touch scrolling. These tests verify the *configuration*, not the real-device behaviour.
- **Files created:** `src/__tests__/auth-screen-layout-test.tsx`. **Modified:** `src/components/ui/screen.tsx`, `src/components/ui/__tests__/screen-test.tsx`, `src/store/index.ts`, `package.json` (`testTimeout`), `CLAUDE.md`, `AI_USAGE.md` (correction #2: AI-generated layout bug found by the developer's on-device test), `IMPLEMENTATION_PLAN.md`. **Dependencies:** none.
- **Checks (actual results):**
  - `npm test -- --watchAll=false` → **229/229 passed** (225 + 4 new) in **8 consecutive runs**, including one after `npx jest --clearCache` (cold, 81 s; warm runs about 10–11 s), with 0 threshold warnings and 0 timeouts. Before the reliability fixes, 2 of 6 runs had 1–3 flaky failures (see above).
  - `npm run lint` → exit 0
  - `npx tsc --noEmit` → exit 0
  - `npx expo export --platform android` → exit 0 (3.2 MB)
  - `npx expo-doctor` → 20/20
- **Manual verification (pending, user, Expo Go Android):** Register → scroll to the bottom → focus Confirm password (it stays above the keyboard) → type → scroll with the keyboard open → reach and press Create account → dismiss the keyboard (layout returns to normal) → repeat the keyboard checks on Login.
- **T15 prerequisites:** T13 is still COMPLETED. T14/T14a don't affect T15's scope.

## T15 — Session restoration on launch
- **Status:** COMPLETED (2026-12-13) — automated checks pass; **real-device verification pending** (the user must test restart and airplane-mode restoration in Expo Go)
- **Objective:** Keep users signed in across restarts (including offline).
- **Prerequisites:** T13
- **Scope:** Change the auth slice's initial status from `signedOut` (T09) to `restoring`, and make the root layout render nothing / keep the splash while restoring (both guards are false during `restoring`, so the auth group would otherwise flash). On root mount: `loadSession()` → `signedIn` or `signedOut`; keep splash visible while `status === 'restoring'` (`SplashScreen.preventAutoHideAsync`/`hideAsync`; T03 removed the template's call, so this must be added back deliberately). No network needed to restore.
- **Acceptance criteria:** Kill + reopen app → still on Home with user's name available; with no stored session → Login; standard checks pass.
- **Checks:** standard checks; unit test of the restore thunk/listener with mocked storage.
- **Manual verification:** Log in, fully close app, reopen (also try in airplane mode) → still signed in.
- **Expected outcome:** Persistent sessions.
- **Outcome:**
  - **Auth states (`features/auth/types.ts`):** `AuthStatus = 'restoring' | 'signedOut' | 'signedIn' | 'restoreFailed'`. **Initial status is now `restoring`** (was `signedOut` in T09).
    - `restoreFailed` is new: SecureStore couldn't be read at launch. It is deliberately **not** `signedOut`, because the session may still exist.
    - The `AuthState` shape is unchanged (`{ status, user }`); only the profile is in Redux.
  - **`src/features/auth/session-restore.ts` (new):** `restoreSession` = `createAsyncThunk<AuthUser | null>('auth/restoreSession')`.
    - Calls the existing `loadSession()` (parsing/validation unchanged; corrupt data is still deleted by it) and resolves **`session.user` only**. Tokens never enter Redux, not even in the action payload (tested).
    - `null` → signed out. A rejection (`SecureStorageError` or timeout) → `restoreFailed`; the stored session is **not** deleted.
    - **No network** (no `/auth/me`, no refresh; that's T17). It doesn't re-save the session.
    - Safety: `RESTORE_TIMEOUT_MS = 10_000`. If SecureStore never answers, the thunk rejects → retry screen, so the splash can never stay up forever. The timer is cleared when the read settles.
    - Dedup: `condition` lets it run only from `restoring` or `restoreFailed`, so a late call can't overwrite a login or logout. Concurrent dispatches share **one** in-flight SecureStore read (`inFlight` promise; SecureStore is a device-wide resource).
  - **`auth-slice.ts`:** initial `restoring`; `extraReducers`: `pending` → `restoring`; `fulfilled` → `signedIn` + user, or `signedOut`; `rejected` → `restoreFailed`. `signedIn`/`signedOut`/selectors are unchanged.
  - **Splash (`expo-splash-screen` ~58.0.15, already installed; SDK 58 docs):**
    - `SplashScreen.preventAutoHideAsync()` at **module scope** of `src/app/_layout.tsx` (docs: "call this in global scope without awaiting"), with errors caught.
    - New `src/hooks/use-hide-splash-screen.ts`: `useHideSplashScreen(ready)` calls `SplashScreen.hide()` **exactly once** (ref-guarded, try/catch) the first time the status leaves `restoring`, then returns `true`.
    - Docs note: from SDK 52, Expo Go shows the **app icon instead of the configured splash**, so the splash's *appearance* can only be judged in a development/release build. The no-flash behaviour can be checked in Expo Go.
  - **Root layout (`src/app/_layout.tsx`) `RootNavigator`:**
    - Dispatches `restoreSession()` once on mount (ref guard).
    - `restoring` → renders **`null`** (no routes, so neither guard decides and nothing flashes) while the splash is up; during a later retry (splash already hidden) → `LoadingState` "Opening your session…".
    - `restoreFailed` → new `SessionRestoreError` (`features/auth/components/session-restore-error.tsx`: `ErrorState` "Couldn't open your session", no storage details, "Nothing has been deleted"; "Try again" → `dispatch(restoreSession())`).
    - `signedIn` / `signedOut` → the unchanged guarded `Stack`. The guards never treat `restoring` as either.
    - Unmounting during restoration is safe: the thunk dispatches to the global store, and no component state is updated by it.
  - **Tests (17 new; 246 total):**
    - `src/features/auth/__tests__/session-restore-test.ts` (11):
      - initial `restoring`
      - saved session → `signedIn` + user, no `fetch`, **no token in state or in the action**
      - no re-save/delete
      - none → `signedOut`; corrupt → `signedOut` + deleted
      - **read failure → `restoreFailed`, session kept, no internal text in state**
      - **retry → `restoring` → `signedIn`**
      - timeout at `RESTORE_TIMEOUT_MS` (fake timers) → `restoreFailed`
      - skipped (no storage read) when already signed in or out (2)
      - concurrent dispatches → 1 storage read
    - `src/__tests__/session-restore-flow-test.tsx` (6; real routes + root layout; `expo-splash-screen` mocked):
      - `preventAutoHideAsync` called
      - **while the read is held: no Login, no tabs, splash not hidden; on release → `/` tabs, Login never shown, `hide` once**
      - saved session → tabs with no network and no token in state
      - no session → `/login`, `hide` once
      - protected deep link → `/login`
      - **SecureStore failure → retry screen (not Login), no internal text, session kept, splash hidden once; "Try again" → loading indicator → tabs, `hide` still once**
  - **Existing tests updated (intent preserved):**
    - `auth-slice-test` and `store-test` now expect the new **initial** state `restoring` (2 assertions + 1).
    - `login-form-test` and `register-form-test` create their store with `{ auth: { status: 'signedOut', user: null } }`, because these forms are only reachable after restoration has finished signed out. The "stays signed out / no sign-in" assertions are unchanged.
    - `navigation-test` and `auth-screen-layout-test` now explicitly mock SecureStore with the shared in-memory helper (the root layout reads it on launch).
  - **Mutation checks** (all files restored byte-identical with `cmp`):
    - storage failure mapped to `signedOut` → 4 failed
    - routes rendered while restoring → 4 failed
    - splash never hidden → 3 failed
    - no timeout → 2 failed
  - **Files created:** `src/features/auth/session-restore.ts`, `src/features/auth/components/session-restore-error.tsx`, `src/hooks/use-hide-splash-screen.ts`, `src/features/auth/__tests__/session-restore-test.ts`, `src/__tests__/session-restore-flow-test.tsx`.
  - **Modified:** `src/features/auth/types.ts`, `src/features/auth/auth-slice.ts`, `src/app/_layout.tsx`, and tests `auth-slice-test.ts`, `store-test.ts`, `login-form-test.tsx`, `register-form-test.tsx`, `navigation-test.tsx`, `auth-screen-layout-test.tsx`. Also `CLAUDE.md`, `README.md`, `IMPLEMENTATION_PLAN.md`. **Dependencies:** none.
  - **Preserved (verified by the unchanged passing suites):** T13 login saves the session and enters the tabs; T14 registration returns to Login without sign-in; T14a layout tests; route guards; tokens only in SecureStore; DevTools sanitizer.
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → **246/246 passed in 5 consecutive runs**, with 0 timeouts and 0 teardown warnings
    - `npm run lint` → exit 0
    - `npx tsc --noEmit` → exit 0
    - `npx expo export --platform android` → exit 0 (3.2 MB)
    - `npx expo-doctor` → 20/20
    - No `console.*` in app code
  - **Limitations:**
    - If secure storage is permanently broken, the user can only retry. There's no "continue to sign-in" escape: adding one would treat an unreadable session as absent, which this task forbids.
    - The token isn't validated or refreshed (T17), so an expired DummyJSON token is still restored as signed in until T17.
  - **Next task:** T16 (Profile tab and logout). Its prerequisite (T15) is COMPLETED (pending the user's device check).

## T16 — Profile tab and logout
- **Status:** COMPLETED (2026-12-13) — automated checks pass; real-device (Expo Go) verification pending
- **Objective:** Profile screen with user's name, username, email, avatar (with fallback) and a Logout button.
- **Prerequisites:** T15
- **Scope:** `(app)/(tabs)/profile.tsx` + `features/profile/components/*`; logout → `clearSession()` + reset auth state + reset RTK Query auth cache → guard returns to Login. Confirmation dialog optional.
- **Acceptance criteria:** Name shown; logout returns to Login; reopening app after logout shows Login; SecureStore emptied (verified by test); standard checks pass.
- **Checks:** standard checks; unit test that logout clears storage.
- **Manual verification:** Profile shows "Emily Johnson"; tap Logout → Login; restart → still Login.
- **Expected outcome:** Auth requirements complete.
- **Outcome (T16):**
  - **Profile tab** (`src/app/(app)/(tabs)/profile.tsx`, scrollable `Screen`, edges `left/right`):
    - Reads the user with `selectCurrentUser` (renders `null` in the instant the user is cleared during logout) and passes it to the presentational `ProfileDetails` (`features/profile/components/profile-details.tsx`).
    - Shows the avatar, full name (`getDisplayName`: "First Last", falling back to the username) as a header, `@username`, and a `Card` with Username and Email rows (each read as one item, e.g. "Email, …").
    - `ProfileAvatar` (`profile-avatar.tsx`, `expo-image`, 96 pt circle) shows the image only for an HTTPS URL (`isUsableImageUrl`). An empty or non-HTTPS URL, or an image load error (`onError`), shows a Feather `user` fallback. The failed URL is remembered, so a different URL is tried again.
    - Logout: a secondary `Button` "Log out" with a hint; `loading` while running (busy and disabled). A failure shows a `FormErrorBanner` (alert).
  - **Logout sequence** (`logOut` thunk, `src/features/auth/logout.ts`):
    1. `clearSession()` deletes `orbitly.session` from SecureStore.
    2. Only after it succeeds: `signedOut()` (status `signedOut`, `user: null`), then `baseApi.util.resetApiState()`.
    3. The root layout's `Stack.Protected` guard switches to Login; there is no manual navigation and no `restoreSession` call.
    - **Deletion failure** (`SecureStorageError`): rejects with the safe value `'sessionNotCleared'` only; no `signedOut`, no cache reset, and the user stays signed in on Profile. `useLogout` (`features/auth/use-logout.ts`) shows `LOGOUT_ERROR_MESSAGE` (no storage details), and the button can be pressed again to retry.
    - **No double logout:** the thunk's `condition` skips it unless `signedIn` and while another logout is running (module flag); the hook also ignores presses while running, and the button is disabled.
    - No network call, no logging; no confirmation dialog (logout is easily undone by signing in again).
  - **Tests (26 new, 272 total):**
    - `src/features/auth/__tests__/logout-test.ts` (8): deletion then sign-out with no user left; still signed in while the deletion is pending; RTK Query cache reset; failure keeps the user signed in and the API state unchanged, with a safe payload; retry after failure; concurrent logout → one deletion; no-op when signed out; a fresh launch afterwards restores nothing.
    - `src/features/profile/components/__tests__/profile-details-test.tsx` (13): name/username/email; Logout button press, busy/disabled state and alert; `getDisplayName`; avatar image for HTTPS, fallback for empty/blank/invalid/HTTP URLs, fallback after a load error, retry with a new URL.
    - `src/__tests__/logout-flow-test.tsx` (5, real routes): Profile shows the restored user (not hard-coded); logout deletes the session, clears auth and the API cache and shows Login, with no fetch and no tokens in state; the next launch opens Login; a deletion failure keeps the user on Profile with a friendly error and the session, and a retry succeeds; a loading state, with repeated presses causing a single deletion and no sign-out before the deletion finishes.
    - **Mutation checks** (each reverted; the file was verified byte-identical afterwards):
      - no cache reset → 1 failed
      - signing out on a deletion failure → 3 failed
      - no in-progress guard → 1 failed
      - signing out before deletion → 8 failed
  - **Files created:** `src/features/auth/logout.ts`, `src/features/auth/use-logout.ts`, `src/features/profile/components/profile-avatar.tsx`, `src/features/profile/components/profile-details.tsx`, and the three test files above.
  - **Modified:** `src/app/(app)/(tabs)/profile.tsx` (placeholder replaced), `CLAUDE.md`, `README.md`, `IMPLEMENTATION_PLAN.md`. **Dependencies:** none (`expo-image` was already installed). No existing test was changed.
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → **272/272 passed (28 suites) in 3 consecutive runs**, with no timeouts, teardown or console warnings
    - `npm run lint` → exit 0
    - `npx tsc --noEmit` → exit 0
    - `npx expo export --platform android` → exit 0 (3.3 MB)
    - `npx expo-doctor` → 20/20
    - No `console.*` in app code
  - **Limitations:**
    - Only the SecureStore session is deleted. Favourites (T26+) will be kept per user (D9).
    - The avatar fallback after a load error and the real SecureStore deletion still need the device check.
  - **Next task:** T17 (session validation and token refresh). Its prerequisite (T16) is COMPLETED (pending the user's device check).

## T17 — Session validation and token refresh (online only)
- **Status:** COMPLETED (2026-12-13) — automated checks pass; real-device verification pending
- **Objective:** When online at startup, validate the token with `/auth/me`; on 401 try `/auth/refresh`; if that fails, sign out.
- **Why:** DummyJSON tokens expire (default 60 min); keeps the session realistic without breaking offline use.
- **Prerequisites:** T16 (and ideally T30 for connectivity; if T30 isn't done, attempt only and treat network errors as "keep session")
- **Scope:** Add a `refreshSession` endpoint (`POST /auth/refresh`, body `{ refreshToken, expiresInMins }`) to `auth-api.ts` as a **mutation** using the T12 private-`queryFn` pattern: validate with `parseSession`, save to SecureStore inside the `queryFn`, and return only `AuthUser`. Use `getCurrentUser` (already a mutation that takes the access token). Validation logic in `features/auth`; refresh writes new tokens to SecureStore; network errors/timeouts never sign the user out.
- **Acceptance criteria:** Expired/invalid token → refresh or sign-out; offline launch keeps the session; tests cover the three branches; standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** Hard to reproduce expiry manually — rely on tests; optionally log in with `expiresInMins: 1` in a temporary local run (revert after).
- **Expected outcome:** Robust session handling.
- **Outcome (T17):**
  - **DummyJSON behaviour verified live (2026-12-13):**
    - `/auth/me`: valid token → 200 (the full user, including `password`/`ssn`); **expired → 401 "Token Expired!"**; malformed or forged → **500 "invalid token"**; no header → 401.
    - `/auth/refresh` with `{ refreshToken, expiresInMins }`: valid → 200 `{ accessToken, refreshToken }` (no profile); invalid → **403 "Invalid refresh token"**; missing → 401.
    - The docs say tokens are also set as cookies; Orbitly always sends the token explicitly.
  - **`validateSession` thunk** (`src/features/auth/session-validation.ts`):
    - Started by the root layout (`restoreThenValidate`) only after `restoreSession` fulfils with a user, and not awaited, so the splash and routes depend on the offline restore alone. Not started after a normal login.
    - Reads tokens with `loadSession()` and calls `getCurrentUser` (on 200 → `valid`).
    - Only a **401** triggers `refreshSession`. A **401/403** from refresh → `logOut()`, which deletes the session first and keeps the user signed in if that fails (`logoutFailed`).
    - Everything else → `kept`: network, timeout, 5xx including the 500 "invalid token", 403/404 from `/auth/me`, invalid bodies, SecureStore read or save failures.
    - No Redux writes on success; the profile isn't updated from `/auth/me`, because re-saving it could race with logout and DummyJSON profiles are static.
    - Mutations are dispatched with `track: false`, so `state.api` stays clean. The thunk runs only while `signedIn`, never twice at once.
  - **`refreshSession` mutation** (`auth-api.ts`, private `queryFn`):
    - `POST /auth/refresh` `{ refreshToken, expiresInMins: 60 }`. The tokens are validated with `parseSession` together with the stored `user`.
    - The new tokens are saved with `replaceSession` **before** success is reported, and the mutation returns `AuthUser` only.
    - A save failure → `CUSTOM_ERROR` with `data.code: 'sessionNotSaved'` (old session kept). The stored session changed meanwhile → `'sessionChanged'` (nothing written).
    - Errors go through `toSafeError` (401/403 → `sessionExpired`, otherwise `sessionRefreshFailed`).
    - Added to `SENSITIVE_ENDPOINTS`.
  - **Race protection:**
    - (a) The thunk is tied to the signed-in `user` object it started with. If that changed (logout, or logout followed by a new login), the result is `stale`: no refresh request, no `logOut()`.
    - (b) `session-storage.ts` writes are serialized (`saveSession` / `replaceSession` / `clearSession`) and `replaceSession` is a compare-and-replace on the refresh token, so a late refresh can't recreate a deleted session or overwrite a newer login.
    - (c) A write waits at most 5 s for the previous one, so a hung native call can't block logout.
    - (d) Reads aren't queued. An earlier draft queued reads too; T15's own timeout test exposed that a hung read would then block every later restore retry, so this was fixed before completion.
  - **Tests (48 new, 320 total):**
    - `session-validation-test.ts` (32): valid, refresh, save-before-success order, logout on 403/401, delete-before-sign-out order, `logoutFailed`, 5 `/auth/me` and 4 `/auth/refresh` temporary-failure cases, save failure, storage read failure, classification tables, 4 race tests, no-request cases, deduplication, and endpoint tests.
    - `session-storage-test.ts` (+8): `replaceSession` and write ordering, including the hang limit and unqueued reads.
    - `session-validation-flow-test.tsx` (7, real routes): background refresh stays on Home; rejected refresh → Login with the session deleted; offline and 503 stay on Home; no request without a session, after a restore failure, or after a normal login.
    - `devtools-test.ts` (+1): real `refreshSession` actions are redacted.
  - **Existing tests updated (intent kept):**
    - `devtools-test` list now includes `refreshSession` (the list is meant to grow).
    - `session-restore-flow-test`: now stubs `fetch` offline. Its "no network request" test now proves the stronger property: the tabs open while the network never answers, the only request is the background `/auth/me` made after `signedIn`, and the session is kept when it fails.
    - `logout-flow-test`: stubs `/auth/me` and checks that no request is made *during logout*.
  - **Mutation checks** (each reverted; files verified byte-identical afterwards):

    | Breakage | Tests failed |
    |---|---|
    | refresh on any `/auth/me` error | 8 |
    | logout on any refresh error | 6 |
    | `signedOut()` instead of `logOut()` | 7 |
    | no compare in `replaceSession` | 4 |
    | success before the save finishes | 3 |
    | no race checks | 4 |
    | validation never started | 6 |
    | `refreshSession` not redacted | 2 |
    | no in-progress guard | 1 |
    | unordered writes | 2 |
  - **Files created:** `src/features/auth/session-validation.ts`, `src/features/auth/__tests__/session-validation-test.ts`, `src/__tests__/session-validation-flow-test.tsx`.
  - **Modified:**
    - Code: `src/features/auth/api/auth-api.ts`, `src/features/auth/session-storage.ts`, `src/store/devtools.ts`, `src/app/_layout.tsx`.
    - Tests: `session-storage-test.ts`, `devtools-test.ts`, `session-restore-flow-test.tsx`, `logout-flow-test.tsx`.
    - Docs: `CLAUDE.md`, `README.md`, `IMPLEMENTATION_PLAN.md`.
    - **Dependencies:** none.
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → **320/320 (30 suites) in 3 consecutive runs**, with no timeouts, teardown or console warnings
    - `npm run lint` → exit 0
    - `npx tsc --noEmit` → exit 0
    - `npx expo export --platform android` → exit 0 (3.3 MB)
    - `npx expo-doctor` → 20/20
    - No `console.*` in app code; the only `signedOut()` dispatch is inside `logOut()`.
  - **Limitations:**
    - A forged or malformed access token gets DummyJSON's 500 and is kept (it can't be told apart from an outage).
    - No request timeout yet (T19). A hanging check only delays the background refresh and never blocks the UI.
    - The check runs once per launch, not on reconnect (T35 may add that).
    - No "session expired" notice on Login (no new UI, per scope).
  - **Next task:** T18 (environment configuration and NASA API key). Its prerequisite (T08) is COMPLETED.

---

# Phase 3 — State management & API layer

## T18 — Environment configuration and NASA API key
- **Status:** COMPLETED (2026-12-14) — automated checks pass. **NASA key parts superseded by T22:** `NASA_APOD_URL`, `NASA_API_KEY`, `NASA_DEMO_KEY`, `resolveNasaApiKey`, `EXPO_PUBLIC_NASA_API_KEY` and `.env.example` were removed when APOD moved to the key-less APOD Basic API. The outcome below is kept as history.
- **Objective:** Central config for API base URLs and the NASA key.
- **Prerequisites:** T08
- **Scope:** `src/services/config.ts` (`DUMMYJSON_BASE_URL`, `SPACEFLIGHT_NEWS_BASE_URL`, `NASA_APOD_URL`, `NASA_API_KEY = process.env.EXPO_PUBLIC_NASA_API_KEY ?? 'DEMO_KEY'`); `.env.example` with `EXPO_PUBLIC_NASA_API_KEY=`; verify Expo SDK 58 env-variable docs. Update README environment section.
- **Acceptance criteria:** Config typed; `.env.local` ignored (already in `.gitignore`); standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** Create `.env.local` with a personal key, restart Metro, confirm (later in T22) requests use it.
- **Expected outcome:** Base URLs swappable for the future backend.
- **Outcome (T18):**
  - **`src/services/config.ts`** (no imports):
    - `DUMMYJSON_BASE_URL = 'https://dummyjson.com'`
    - `SPACEFLIGHT_NEWS_BASE_URL = 'https://api.spaceflightnewsapi.net/v4'` (live `GET /articles/?limit=1` → 200 on 2026-12-14)
    - `NASA_APOD_URL = 'https://api.nasa.gov/planetary/apod'` (still **503** with `DEMO_KEY` on 2026-12-14, so D6 stands)
    - `NASA_DEMO_KEY`
    - `NASA_API_KEY = resolveNasaApiKey(process.env.EXPO_PUBLIC_NASA_API_KEY)`
  - **Deviation from the plan's `?? 'DEMO_KEY'`:** a blank value also falls back, because a copied `.env.example` gives `""`, and `??` would keep it and break every APOD request. A configured key is trimmed.
  - **Expo SDK 58 docs checked:**
    - Variables must be read with static dot notation to be inlined. The value is inlined into the bundle, so it isn't secret.
    - The docs say a changed value needs a **full reload** (not necessarily a restart); the README recommends `npx expo start --clear` as the reliable option.
  - **`auth-api.ts`** imports `DUMMYJSON_BASE_URL` from config; the local constant is removed. Endpoints and behaviour are unchanged: the existing tests assert the literal URLs for `/auth/login`, `/users/add`, `/auth/me` and `/auth/refresh`.
  - **`.env.example`** was created with an empty `EXPO_PUBLIC_NASA_API_KEY=` and comments. `.env*.local` was already gitignored (`git check-ignore` confirms `.env.local`), and `.env.example` is not ignored. No `.env.local` was created.
  - **Tests:** `src/services/__tests__/config-test.ts` (10): URLs, HTTPS and no trailing slash; the env key is used; fallback when undefined, empty or blank; trimming; a `resolveNasaApiKey` table. Each env test uses `jest.isolateModules` and restores the variable in `afterEach`.
    - **Mutation checks:** plain `??` → 4 failed; env ignored → 2 failed (reverted, file byte-identical).
  - **Bundle check:** `EXPO_PUBLIC_NASA_API_KEY=orbitly-temp-bundle-check npx expo export --platform android` (a dummy value, set for that one command only). The value was found inlined in the Hermes bundle, with no `EXPO_PUBLIC_NASA_API_KEY` reference left, and the export was deleted afterwards. Without the variable, the bundle contains `DEMO_KEY`.
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → **330/330 (31 suites) in 2 consecutive runs**
    - `npm run lint` → exit 0
    - `npx tsc --noEmit` → exit 0
    - `npx expo export --platform android` → exit 0 (3.3 MB)
    - `npx expo-doctor` → 20/20
    - `NASA_API_KEY` isn't used anywhere outside `config.ts`; no `console.*` in app code.
  - **Files:** created `src/services/config.ts`, `src/services/__tests__/config-test.ts`, `.env.example`; modified `src/features/auth/api/auth-api.ts`, `README.md`, `CLAUDE.md`, `IMPLEMENTATION_PLAN.md`. **Dependencies:** none.
  - **Next task:** T19 (API base query: timeouts and error mapping). Its prerequisite (T18) is COMPLETED.

## T19 — API base query: timeouts and error mapping
- **Status:** COMPLETED (2026-12-14) — automated checks pass
- **Objective:** Shared base query with timeout and a typed `AppError` mapper.
- **Prerequisites:** T18
- **Scope:** `services/api/app-error.ts` (`toAppError(FetchBaseQueryError | SerializedError)` → `{ kind, message }`), timeout via `fetchBaseQuery({ timeout })`, used by `baseApi`. Unit tests for mapping (FETCH_ERROR, TIMEOUT_ERROR, PARSING_ERROR, 401, 5xx).
- **Acceptance criteria:** Tests pass; standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** Not applicable (pure logic).
- **Expected outcome:** Consistent error UX.
- **Outcome (T19):**
  - **Timeout:** `baseApi` uses `fetchBaseQuery({ timeout: REQUEST_TIMEOUT_MS, fetchFn: fetchPreservingTimeouts })`. The RTK 2.16 `timeout` option (checked in the installed source and the docs) aborts the request through a signal with a `TimeoutError` reason.
    - **15 s:** slow mobile networks and occasionally slow DummyJSON/NASA responses, while still failing fast enough for the offline-first fallback to cached content.
    - There's one value for all endpoints, and no `baseUrl`, so absolute URLs to all three hosts work (tested).
  - **Finding: timeouts on React Native.** RN 0.88's `fetch` is whatwg-fetch, which rejects every aborted request with `DOMException('Aborted', 'AbortError')`. RTK only reports `TIMEOUT_ERROR` for errors named `TimeoutError`, so **on a device every timeout would have been reported as `FETCH_ERROR`**.
    - `fetchPreservingTimeouts` rethrows a `TimeoutError` when the request's signal was aborted with a timeout reason. RN 0.88's own `AbortSignal` supports `reason`.
    - Other aborts and network errors pass through unchanged.
  - **`src/services/api/app-error.ts`:**
    - `toAppError(FetchBaseQueryError | SerializedError)` → `{ kind, message }`, with fixed `AppErrorMessages`.
    - **Mapping:**
      - `FETCH_ERROR` → network; `TIMEOUT_ERROR` and HTTP 408 → timeout; `PARSING_ERROR` → invalid-response.
      - 401 → unauthorized; 403 → forbidden; 404/410 → not-found; 429 → rate-limited; 5xx → server; other 4xx → client.
      - `CUSTOM_ERROR` → unknown (its text isn't trusted).
      - `SerializedError` → unknown, or timeout when `name === 'TimeoutError'`. Its message and stack are never used.
      - Malformed or unknown values → unknown.
    - The `switch` is exhaustive at compile time (`never`). The mapper is pure, with no imports beyond types.
  - **Auth (T13–T17) unchanged:**
    - `toSafeError` already maps `TIMEOUT_ERROR` to `AuthErrorMessages.timeout`.
    - T17 classifies by numeric status only, so timeouts on `/auth/me` and `/auth/refresh` keep the session (now tested with the real 15 s timeout).
    - 401/403 refresh rejections still go through `logOut()` (existing tests).
    - No request bodies, paths, SecureStore ordering or compare-and-replace logic changed.
  - **Tests (48 new, 378 total):**
    - `app-error-test.ts` (34): every variant; HTTP 401/403/404/410/408/429/400/409/422/5xx/302/0/600; serialized errors with and without fields; unexpected values; messages never contain the body, tokens, URLs or stack.
    - `base-api-test.ts` (11): timeout fires at exactly 15 s for both RN-style and standard fetch; a real network failure stays `FETCH_ERROR`; success; HTTP and parsing errors go through `toAppError`; three hosts unchanged; 4 wrapper unit tests.
    - `session-validation-test.ts` (+2): `/auth/me` timeout → kept; `/auth/refresh` timeout → kept with the old session.
    - `auth-api-test.ts` (+1): login timeout → friendly timeout error, nothing saved.
  - **Mutation checks** (reverted; files byte-identical afterwards):

    | Breakage | Tests failed |
    |---|---|
    | no fetch wrapper | 2 |
    | no timeout | 5 |
    | 401 → server | 1 |
    | parsing error exposes the body | 2 |
    | serialized message exposed | 2 |
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → **378/378 (33 suites) in 3 consecutive runs**
    - `npm run lint` → exit 0
    - `npx tsc --noEmit` → exit 0
    - `npx expo export --platform android` → exit 0 (3.3 MB)
    - `npx expo-doctor` → 20/20
    - No `console.*` in app code; the only `signedOut()` dispatch is in `logOut()`.
  - **Files:**
    - Created: `src/services/api/app-error.ts`, `src/services/api/__tests__/app-error-test.ts`, `src/services/api/__tests__/base-api-test.ts`.
    - Modified: `src/services/api/base-api.ts`, `src/features/auth/__tests__/session-validation-test.ts`, `src/features/auth/api/__tests__/auth-api-test.ts`, `CLAUDE.md`, `README.md`, `IMPLEMENTATION_PLAN.md`.
    - **Dependencies:** none.
  - **Limitations:**
    - The RN timeout fix is verified against the installed RN and whatwg-fetch source plus simulated tests, not on a device. A real request needs a slow network to observe.
    - No UI uses `toAppError` yet (from T22).
  - **Next task:** T20 (discovery domain model and normalisers). Its prerequisite (T02) is COMPLETED.

## T20 — Discovery domain model and normalisers
- **Status:** COMPLETED (2026-12-14) — automated checks pass
- **Objective:** `DiscoveryItem` app model + DTO types + type guards + normalisers for news and APOD.
- **Why:** Different APIs → one card/details model; safe handling of missing fields.
- **Prerequisites:** T02
- **Scope:** `features/discovery/types.ts` (`NewsArticleDto`, `ApodDto`, `DiscoveryItem { id, source: 'news'|'apod', sourceId, title, summary, imageUrl|null, mediaType, publishedAt, sourceName, externalUrl, credit? }`), `normalizers.ts`, `discovery-id.ts` (`buildDiscoveryId`, `parseDiscoveryId`). Fixtures copied from real responses. Tests: valid mapping, missing image → null, missing title → dropped, APOD video handling, id parse/build round-trip, malformed id rejected.
- **Acceptance criteria:** Tests pass; standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** Not applicable (pure logic).
- **Expected outcome:** Meaningful test #2 (normalisation).
- **Outcome (T20):**
  - **API shapes re-verified live (2026-12-14):**
    - Spaceflight News `GET /v4/articles/` → 200, with exactly the fields in §1.2. The raw bytes are correct UTF-8; garbled text seen in a console was a Windows cp1252 display artefact, not API data.
    - **APOD:** `api.nasa.gov/planetary/apod` still answers **503**.
      - `nasa/apod-api` (README, home page, commits `db0ea9d`/`9f9e4f5`): since 2026-09-10 it only passes requests through to `science.nasa.gov/wp-json/wp/v2/apod-basic/`, which **"will be taken offline on December 1, 2026"**.
      - The new feed answers **200** without a key and uses a **new format**:
        - HTML in `explanation`/`credit`/`copyright`
        - `hdurl` = image (for videos, a still frame); raw `url` = `permalink` (a page)
        - new fields `post_id, permalink, alt, credit, basic_html, basic_html_url`
        - `media_type` `image | video | iframe`
      - The pass-through set `url = hdurl`. Legacy responses (the README before the change) used `url` = standard image or video embed, with plain text.
  - **Files created:**
    - `src/features/discovery/types.ts`: the DTOs (`NewsArticleDto`, `NewsArticlesPageDto`, `ApodDto` covering both formats), `DiscoveryItem`, `DiscoverySource`, `DiscoveryMediaType`.
    - `src/features/discovery/discovery-id.ts`
    - `src/features/discovery/normalizers.ts`
    - `src/features/discovery/__fixtures__/api-responses.ts`: real responses. Spaceflight News page with 2 articles; current-format APOD image and video entries (only `basic_html` omitted); the legacy README `count=` example with 5 entries, including a real messy title ending in `\r\nCredit:`.
    - Tests: `src/features/discovery/__tests__/normalizers-test.ts`, `discovery-id-test.ts`.
  - **Model decisions** (the plan didn't fix these types):
    - `mediaType` is `'article' | 'image' | 'video' | 'other'`; `iframe` and unknown types become `other`.
    - `publishedAt` and `externalUrl` are `string | null` rather than invented values.
    - `credit` holds APOD credit/copyright as plain text with its "Image Credit:" label removed, or the news authors.
    - `sourceName` falls back to `Spaceflight News`, or is `NASA APOD`.
  - **ID format** `<source>-<sourceId>` (kept from CLAUDE.md §3.6), with strict per-source validation: news is a positive safe integer with no leading zeros; APOD is a real calendar date ≥ 1995-06-16. Unknown or wrong-case prefixes, extra text and impossible dates are rejected.
  - **Image rules:**
    - News: any HTTPS `image_url`, since CDN paths often lack an extension.
    - APOD image: `url` if it is an image file (legacy), otherwise an HTTPS `hdurl`.
    - APOD video/other: only an image **file** from `thumbnail_url`, `hdurl` or `url`, so YouTube embeds and pages are never used. In the current format a video gets its still frame.
  - **Tests (115 new, 493 total):** real-fixture mapping for news, current and pass-through APOD image/video, and legacy APOD; missing or invalid images → `null`; missing, blank, markup-only or non-string titles → dropped; invalid IDs and dates → dropped; fallbacks; HTML/entity decoding; deduplication; 12 malformed-input "never throws" cases; ID round-trips, cross-source distinctness and 26 malformed IDs.
  - **Mutation checks** (reverted; files byte-identical afterwards):

    | Breakage | Tests failed |
    |---|---|
    | HTTP news images accepted | 1 |
    | video URL used as the image | 4 |
    | empty title allowed | 7 |
    | parse accepts unknown sources | **0 at first** → 3 after adding unknown-prefix + valid-date cases |
    | no calendar check | 6 |
    | raw HTML summary | 2 |
    | page URL used as the image | 2 |
  - **Fix during the task:** the first fixture file lived in `__tests__/`, and Jest ran it as an empty suite. It moved to `__fixtures__/`, and the incorrect CLAUDE.md note from T09 was corrected.
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → **493/493 (35 suites) in 3 consecutive runs**
    - `npm run lint` → exit 0
    - `npx tsc --noEmit` → exit 0
    - `npx expo export --platform android` → exit 0 (3.3 MB)
    - `npx expo-doctor` → 20/20
  - **Dependencies:** none. No app code outside `features/discovery` changed.
  - **For T22 (not changed here):**
    - `NASA_APOD_URL` (T18) points at a retired endpoint, and the T22 plan (`start_date`/`end_date`, `api_key`, 429) describes the old API.
    - T22 must decide, with the user, whether to switch to `https://science.nasa.gov/wp-json/wp/v2/apod-basic/`, which needs no key and makes `EXPO_PUBLIC_NASA_API_KEY` unnecessary.
    - The normalisers already accept that feed.
  - **Next task:** T21 (Spaceflight News API endpoints). Its prerequisites (T19, T20) are COMPLETED.

## T21 — Spaceflight News API endpoints
- **Status:** COMPLETED (2026-12-14) — automated checks and a live API check pass
- **Objective:** RTK Query `getNewsArticles({ limit })` and `getNewsArticle(id)`.
- **Prerequisites:** T19, T20
- **Scope:** `features/discovery/api/news-api.ts`; `transformResponse` validates + normalises; invalid/empty → error. Tags for refetch. Re-check live response before coding.
- **Acceptance criteria:** Hooks typed; a temporary manual run (or test with mocked fetch) shows normalised items; standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** Verified when Home uses it (T24).
- **Expected outcome:** News data layer.
- **Outcome (T21):**
  - **API re-verified (2026-12-14):**
    - Live: `GET /v4/articles/?limit=3` → 200; `GET /v4/articles/41423/` → 200; `/articles/999999999/` and `/articles/abc/` → **404** `{detail}`.
    - OpenAPI schema (`/v4/schema/?format=json`, v4.39.1): list params include `limit`, `offset` (≤ 10,000), `ordering`, `search`…; `{id}` is an integer; `Article` and `PaginatedArticleList` match the T20 DTOs exactly. **No T20 change was needed.**
    - `limit=0` and `limit=-1` silently return the default 10. `limit=500` took ~12 s; `limit=1000` returned a Cloudflare `text/plain` **504**.
  - **Implemented** `src/features/discovery/api/news-api.ts`:
    - `getNewsArticles({ limit })` → `GET ${SPACEFLIGHT_NEWS_BASE_URL}/articles/?limit=N` → `DiscoveryItem[]`. `toNewsLimit` clamps to 1–100 (non-finite → 20).
    - `getNewsArticle(id)` → `GET …/articles/{id}/` → `DiscoveryItem`. `id` is the news source ID (`"41423"`), validated with `isValidSourceId` before any request; the body must be that article.
    - Both use a `queryFn` around the shared `baseQuery` (15 s timeout kept), injected into `baseApi` via `enhanceEndpoints({ addTagTypes: ['NewsArticle'] })`. Hooks `useGetNewsArticlesQuery`, `useGetNewsArticleQuery`.
    - Errors: invalid 2xx bodies → `PARSING_ERROR` (→ `invalid-response`); HTTP errors keep their status, bodies dropped; non-JSON 4xx/5xx bodies restored to their HTTP status (→ `server` for the Cloudflare 504); malformed ID → `INVALID_NEWS_ID_ERROR`, no request.
    - Tags: list → `NewsArticle:LIST` + `NewsArticle:<item.id>`; article → `NewsArticle:news-<id>`; both also on failure.
  - **Deviation from the plan's "invalid/empty → error":** a valid page with `results: []` returns `[]`, so Home's required empty state (T24) is reachable. A non-empty page in which no article normalises, or any body that isn't a page, is an `invalid-response` error. The feed cache (T35) must still never store an empty list (§3.9). Easy to flip if the user prefers.
  - **Why `queryFn`:** checked in RTK 2.16's `buildThunks.ts`: a throw from `transformResponse` is `console.error`-ed and rejects with a `SerializedError` (→ `unknown`).
  - **Tests:** `src/features/discovery/api/__tests__/news-api-test.ts` (53): shared `baseApi` instance and `api` slice; hooks; URL and method; 6 limit-clamping cases; real-fixture normalisation; cache reuse; malformed articles skipped and deduplicated; genuine empty page → `[]`; all-malformed page and 6 invalid bodies → `invalid-response`; captive-portal HTML; single URL, normalisation, 5 invalid bodies (incl. a different article), 8 malformed IDs with no request; per endpoint: HTTP 404/429/500/503, non-JSON 504, network, 15 s timeout; tags (provided, on failure, refetch after invalidation).
  - **Mutation checks** (file restored byte-identical with `cmp`):

    | Breakage | Tests failed |
    |---|---|
    | all-malformed page treated as empty | 1 |
    | non-JSON 5xx reported as invalid response | 2 |
    | list tags without item IDs | 1 |
    | no ID validation | 8 |
    | any article accepted as the requested one | 1 |
    | HTTP error body kept | 8 |
    | no upper limit clamp | 1 |
  - **Live verification (temporary Jest test, deleted afterwards):** through the real store and endpoints, `limit: 5` → 5 items `news-41423 … news-41419`, all with the required fields; `getNewsArticle('41423')` equal to the list's first item; `'999999999'` → `{ status: 404, data: null }`. The jest-expo `fetch` can't reach the network (Expo's native-backed fetch), so only that check backed `fetch` with Node's `https`.
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → **546/546 (36 suites) in 3 consecutive runs**
    - `npm run lint` → exit 0
    - `npx tsc --noEmit` → exit 0
    - `npx expo export --platform android` → exit 0 (to a temp directory, then removed)
    - `npx expo-doctor` → 20/20
  - **Files:** created `src/features/discovery/api/news-api.ts`, `src/features/discovery/api/__tests__/news-api-test.ts`; modified `CLAUDE.md` (§1.2, new §3.4b), `README.md`, `IMPLEMENTATION_PLAN.md`, `AI_USAGE.md`. **Dependencies:** none.
  - **Limitations:** no screen uses the endpoints yet (T24); the endpoints aren't in the app bundle until then. Only the first page is fetched (no `offset` pagination; not in scope).
  - **For T22 (not changed here):** `api.nasa.gov/planetary/apod` and the T22 plan's `start_date`/`end_date`/`api_key` still describe the retired API; the endpoint decision remains open. Follow §3.4b's `queryFn` / error / empty-list pattern.
  - **Next task:** T22 (NASA APOD endpoints). Its prerequisites (T19, T20) are COMPLETED; it first needs the user's APOD endpoint decision.

## T22 — NASA APOD API endpoints (APOD Basic API)
- **Status:** COMPLETED (2026-12-14) — automated checks and a live API check pass
- **Objective:** RTK Query `getRecentApod({ days })` (APOD Basic date range + `per_page`) and `getApodByDate(date)` (`/{YYMMDD}`), on NASA's replacement **APOD Basic API** `https://science.nasa.gov/wp-json/wp/v2/apod-basic` (no API key).
- **Prerequisites:** T19, T20 (and T21's endpoint pattern)
- **Scope:**
  - `features/discovery/api/apod-api.ts`, using the T20 normalisers.
  - Migrate `services/config.ts` from the retired `api.nasa.gov/planetary/apod` to the APOD Basic base URL, and remove all NASA key configuration (`NASA_API_KEY`, `NASA_DEMO_KEY`, `resolveNasaApiKey`, `EXPO_PUBLIC_NASA_API_KEY`, `.env.example`).
  - Strict `YYYY-MM-DD` validation and `YYMMDD` conversion; `per_page` ≤ 25; videos never use a video/page URL as an image.
  - HTTP 404/429/5xx, non-JSON pages, network and timeout failures as typed errors.
- **Acceptance criteria:** Failure produces a typed `AppError` without crashing; an APOD failure doesn't affect news or auth; standard checks pass.
- **Checks:** standard checks + temporary live check.
- **Manual verification:** Verified in T25 (APOD section on Home).
- **Expected outcome:** APOD data layer that tolerates outages.
- **Outcome (T22):**
  - **Contract verified (2026-12-14):**
    - Sources: NASA's "APOD Feed And API User Guide" PDF (linked from api.nasa.gov) and live requests.
    - Matches the guide:
      - list `?page=&per_page=` and `?date_from=YYMMDD&date_to=YYMMDD` → JSON array, newest first
      - single `/{YYMMDD}` → object
      - `per_page` capped at 25; no key
    - **Not in the guide, found live:**
      - `per_page=30` silently returns 25, and `per_page=0` returns 1. The default page size is 10, so `per_page` is always sent.
      - Ranges are inclusive and can be combined with `per_page`; a reversed range → `200 []`.
      - `YYMMDD` maps 95–99 → 19xx and 00 → 2000.
      - Impossible date (`261299`) or malformed code → **400**; no entry (`950615`, `270101`) → **404** `apod_basic_not_found`.
      - Video `hdurl` is a `.jpg` still frame and `url` is the page.
  - **No T20 change needed:** the normalisers already handle the current format (inspected and confirmed live).
  - **Implemented:**
    - `getRecentApod({ days })`
      - `days` is clamped to 1–25 (non-finite → 7).
      - Request: `?date_from=<UTC today − days>&date_to=<UTC today>&per_page=<days>`. The window has one extra day because today's APOD isn't published until ~05:00 UTC.
      - Entries outside the window are dropped; the rest are sorted newest first and limited to `days`. Fewer entries are returned as-is, never padded.
      - `[]` → `[]`. Non-array, or a non-empty array with no usable entry → `invalid-response`.
    - `getApodByDate(date)`
      - Strict date validation (real date, ≥ 1995-06-16, ≤ 2094) via `toApodDateCode`; an invalid date returns `INVALID_APOD_DATE_ERROR` with no request.
      - URL `/{YYMMDD}`. The response's date must equal the requested date.
    - Tags: `Apod:LIST` + `Apod:<item.id>`, and `Apod:apod-<date>`, both also on failure.
    - `src/services/api/query-errors.ts` (new): `toSafeQueryError` / `invalidResponseError` generalise T21's private helpers. HTTP errors keep their status with the body dropped; a non-JSON 4xx/5xx page keeps its status; an invalid 2xx body → `PARSING_ERROR` → `invalid-response`. `news-api.ts` was left unchanged as instructed and still has its own copies (follow-up refactor suggested).
  - **Config:**
    - `NASA_APOD_URL` → `NASA_APOD_BASE_URL`. Removed `NASA_DEMO_KEY`, `resolveNasaApiKey` and `NASA_API_KEY`.
    - Deleted `.env.example`, since its only entry was the NASA key.
    - Updated `config-test.ts` (the 7 env/key tests are gone; it now asserts that only the 3 URLs are exported) and `base-api-test.ts` (APOD host). Corrected the stale "NASA DEMO_KEY" comment in `app-error.ts`.
  - **Tests:** `src/features/discovery/api/__tests__/apod-api-test.ts` (88):
    - shared `baseApi`, hooks, and an APOD outage not affecting news in the same store
    - 6 date conversions, 11 rejected dates, UTC window incl. month/year boundary
    - exact list URL, 8 `days` clamps
    - real image and video normalisation with no HTML left; sorting and limiting; fewer entries not padded; malformed/duplicate/out-of-range entries skipped; empty `[]`; all-unusable and out-of-range-only → invalid; 5 invalid bodies; invalid JSON and an HTML 200
    - media: video `.mp4` hdurl, missing hdurl, iframe embed → `imageUrl: null`; image without hdurl; missing optional fields
    - single: URL, 1990s/2000s codes, normalisation, date mismatch, 5 invalid bodies, 9 invalid dates with no request
    - per endpoint: HTTP 404/400/429/500/503, text 504 and HTML 502, network, 15 s timeout
    - tags: provided, on failure, LIST refetch only the list, date tag refetches both
  - **Mutation checks** (files restored byte-identical with `cmp`). 13 mutations, all caught after one test fix:

    | Breakage | Tests failed |
    |---|---|
    | 4-digit year in code | 18 |
    | window without the extra day | 12 |
    | no 2094 limit | 2 |
    | any date accepted as the requested one | 1 |
    | all-unusable list treated as empty | 2 |
    | no window filter | 2 |
    | no `days` cap on results | **0 at first** → 1 after fixing the test (its entries were outside the window, so the filter hid the cap) |
    | oldest first | 4 |
    | no 25 cap | 2 |
    | list tags without item IDs | 2 |
    | no date validation | 9 |
    | non-JSON 5xx reported as invalid | 5 |
    | HTTP body kept | 10 |
  - **Live verification** (temporary Jest test with Node `https`, deleted afterwards):
    - `?date_from=261207&date_to=261214&per_page=7` → 7 entries `apod-2026-12-13 … 2026-12-07` (incl. the 12-09 video), all images HTTPS image files
    - `/261213` → image with the `.jpg` `hdurl`, permalink, plain-text summary and credit
    - `/261209` → video with its `.jpg` still frame, not the page
    - `/261231` → `{ status: 404, data: null }`
    - `1995-06-15` → rejected locally, no request
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → **627/627 (37 suites) in 3 consecutive runs** (546 + 88 new − 7 removed key tests)
    - `npm run lint` → exit 0
    - `npx tsc --noEmit` → exit 0
    - `npx expo export --platform android` → exit 0 (to a temp directory, then removed)
    - `npx expo-doctor` → 20/20
  - **Files:**
    - Created: `src/features/discovery/api/apod-api.ts`, `src/features/discovery/api/__tests__/apod-api-test.ts`, `src/services/api/query-errors.ts`.
    - Modified: `src/services/config.ts`, `src/services/__tests__/config-test.ts`, `src/services/api/__tests__/base-api-test.ts`, `src/services/api/app-error.ts` (comment only), `CLAUDE.md`, `README.md`, `IMPLEMENTATION_PLAN.md`, `AI_USAGE.md`.
    - Deleted: `.env.example`.
    - **Dependencies:** none.
  - **Limitations:**
    - At most 25 entries (one request); no multi-page fetching.
    - "Today" comes from the device clock (in UTC). A badly wrong clock shifts the window, and before 1995 or after 2094 it gives `INVALID_APOD_DATE_ERROR`.
    - No screen uses the endpoints yet (T25).
  - **Next task:** T23 (DiscoveryCard component). Its prerequisites (T07, T20) are COMPLETED.

---

# Phase 4 — Main application

## T23 — DiscoveryCard component
- **Status:** COMPLETED (2026-12-14) — automated checks pass; visual check in T24
- **Objective:** Card with image (expo-image, fallback), source badge (News / APOD), title, summary (2–3 lines), date, favourite indicator.
- **Prerequisites:** T07, T20
- **Scope:** `features/discovery/components/discovery-card.tsx`; whole card pressable (≥48dp), accessibility label; RNTL test (renders title, fallback when `imageUrl` null, `onPress` fires).
- **Acceptance criteria:** Test passes; standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** Visible in T24.
- **Expected outcome:** Reusable card for Home and Favourites.
- **Outcome (T23):**
  - **Component:** `src/features/discovery/components/discovery-card.tsx`.
    - `DiscoveryCard({ item: DiscoveryItem, isFavourite: boolean, onPress: () => void, style?, testID? = 'discovery-card' })`. Purely presentational: no fetching, Redux, navigation or favourite toggling.
    - Also exports `getSourceLabel(item)` and `getDiscoveryCardLabel(item, isFavourite)`.
  - **Layout:** a `Pressable` wrapping the shared `Card` (`padded={false}`):
    - a full-width 16:9 media area (`aspectRatio`, no fixed height)
    - a body with a row containing the source badge and, on the right, the favourite heart
    - the title (`heading`, 3 lines max)
    - a meta line (`caption`, `textMuted`): news shows `publisher · date`, APOD shows only the date because the badge already says APOD
    - the summary (`body`, `textSecondary`, 3 lines max)
    - Tokens only; badge `Radius.sm`; pressed state `Opacity.pressed`; `minHeight: TouchTarget`.
  - **Source badge:** Feather `file-text` + "News", or `aperture` + "APOD" (`accent` on `surfaceElevated`). APOD videos read "APOD video", and the thumbnail gets a `play` marker on an `overlay` circle.
  - **Image (`expo-image`, already installed):**
    - `contentFit="cover"`, default disk cache (helps offline, §3.9).
    - `recyclingKey={item.id}`, so recycled list rows never flash the previous item's picture.
    - `transition={{ duration: 200, skipOnCacheHit: 'all' }}`. Checked against the SDK 58 `expo-image` docs (58.0.19).
    - Placeholder (source icon on `surfaceElevated`, same 16:9 area) when `imageUrl` is `null` or `onError` fires. The failed URL is remembered, so a reused card retries a different item's image.
  - **Dates:** `formatDate` (existing util). News timestamps → local calendar date; APOD → calendar date. Missing or invalid → hidden with no dangling separator. Empty summary → not rendered.
  - **Favourite indicator:** a Feather `heart` in `primary`, only when `isFavourite`. Feather has no filled heart, so the icon's presence is the signal.
  - **Accessibility:**
    - The whole card is one `button` with the label "`<News|APOD|APOD video>: <title>. <publisher (news)>. <date>. In favourites`" and the hint "Opens the details".
    - The image is `accessible={false}` and the icons are decorative, so nothing is announced twice.
    - The summary isn't in the label, to keep it short; the Details screen reads it in full.
  - **Tests:** `src/features/discovery/components/__tests__/discovery-card-test.tsx` (24). Items come from the real API fixtures through the real normalisers.
    - title, summary and publisher/date; 3-line limits
    - badge for news / APOD image / APOD video; APOD date without a repeated publisher; video marker
    - image source, `recyclingKey`, `contentFit`
    - placeholder for `null`, after a load error, and when a failed card is reused for an item with or without an image
    - heart shown, hidden and updated on rerender
    - `onPress` once; one button with the exact label and hint; image and icons not separately accessible; 48 dp minimum; theme colours
    - missing date, summary and image; an unparseable date
  - **Mutation checks** (file restored byte-identical with `cmp`). 10 mutations, all caught after one added test:

    | Breakage | Tests failed |
    |---|---|
    | `onPress` not wired | 1 |
    | heart always shown | 1 |
    | `imageUrl: null` not checked | **0 at first** → 1 after adding the "reused card with no image" test (a real bug: an empty `Image` instead of the placeholder) |
    | load error ignored | 2 |
    | wrong source label | 4 |
    | no `recyclingKey` | 1 |
    | summary not clamped | 1 |
    | image announced separately | 1 |
    | separator kept with a missing date | 3 |
    | no minimum touch target | 1 |
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → **651/651 (38 suites) in 3 consecutive runs**
    - `npm run lint` → exit 0
    - `npx tsc --noEmit` → exit 0
    - `npx expo export --platform android` → exit 0 (to a temp directory, then removed)
    - `npx expo-doctor` → 20/20
  - **Files:**
    - Created: the component and its test.
    - Modified: `CLAUDE.md` (§3.14), `README.md`, `IMPLEMENTATION_PLAN.md`, `AI_USAGE.md`.
    - **Dependencies:** none.
  - **Limitations:**
    - Not yet rendered by any screen, so its look on a device is first checked in T24.
    - Jest can't show real image loading, layout or text truncation.
  - **Next task:** T24 (Home screen: news feed). Its prerequisites (T21, T23) are COMPLETED.

## T24 — Home screen: news feed
- **Status:** COMPLETED (2026-12-14) — automated checks pass; **manual Expo Go check pending (user)**
- **Objective:** Home lists news articles as cards with loading, error (retry), empty states and pull-to-refresh.
- **Prerequisites:** T21, T23
- **Scope:** `(app)/(tabs)/index.tsx` + `features/discovery/components/news-feed.tsx`; `FlatList` with sensible `keyExtractor`, `initialNumToRender`; card press → `router.push` to `/discovery/news-<id>`.
- **Acceptance criteria:** Online → cards; airplane mode at first launch → error state with Retry; standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** Open Home → loading → news cards; pull down to refresh; tap card → details route opens with the ID.
- **Expected outcome:** Core discovery experience.
- **Outcome (T24):**
  - **`NewsFeed`** (`src/features/discovery/components/news-feed.tsx`): `{ onPressItem(item), ListHeaderComponent?, testID? = 'news-feed' }`.
    - Data: `useGetNewsArticlesQuery({ limit: NEWS_FEED_LIMIT })` (= `DEFAULT_NEWS_LIMIT`, 20).
    - **No data yet:** `ListHeaderComponent` plus `LoadingState` ("Loading space news…"), or `ErrorState` ("Couldn't load space news", the `toAppError(error).message`, Retry → `refetch()`) once the request has failed.
      - RTK's `isError` is `status === 'rejected'`, which is false while a retry is pending, so the spinner replaces the error during Retry.
    - **Data loaded** (even `[]`): one `FlatList`.
      - `keyExtractor = item.id`, `initialNumToRender = 4` (tall cards), separator `Spacing.three`.
      - `ListEmptyComponent = EmptyState` ("No space news right now / Pull down to check again."), so pull-to-refresh also works when empty.
      - `RefreshControl` themed with `primary` / `surface`.
      - `DiscoveryCard isFavourite={false}` (favourites are T26+).
    - **Pull-to-refresh:** local `isRefreshing` around `await refetch()`, so only a user pull shows the spinner. Cards stay visible during the refresh, and a failed refresh keeps the last successful list (RTK keeps `data`).
  - **Home** (`src/app/(app)/(tabs)/index.tsx`):
    - `Screen edges={['top','left','right']}` with `NewsFeed` and a "Space news" title header.
    - Card press → `router.push({ pathname: '/discovery/[id]', params: { id: item.id } })`, so only the canonical ID is passed (e.g. `/discovery/news-41423`).
    - The route already exists as the **T09 placeholder** ("Discovery details / Item ID: …"); the real Details screen is T26. Typed routes needed no workaround.
  - **Design change during the task:** the header is also rendered above the loading and error states. Without it, Home showed only a spinner with no title while loading or offline. T25 can put the APOD section in this header, so APOD stays visible when the news fails (D6).
  - **Existing tests updated** (the Home tab now loads news, so router tests that reach Home must not hit the network):
    - `navigation-test.tsx`: answers news `fetch` with the real fixture; asserts the "Space news" header instead of the old placeholder text; resets the API cache inside `act`.
    - `session-validation-flow-test.tsx`: `serve()` answers the news URL offline without recording it. The DummyJSON request lists are asserted exactly as before, and any other unexpected URL still throws.
    - `session-restore-flow-test.tsx`: the "never answers" stub rejects non-DummyJSON requests; it still asserts exactly one auth request (`/auth/me`).
  - **New tests:**
    - `src/features/discovery/components/__tests__/news-feed-test.tsx` (14), real store and endpoint with mocked `fetch`:
      - loading state (with header); request URL and limit; cards in order, no favourite heart; `keyExtractor` / `initialNumToRender`; `onPressItem` gets the item
      - 503 → friendly error with no raw body, header kept; offline message; unusable response → error, not empty
      - Retry → spinner while in flight → cards; Retry still offline → error again, stable
      - empty → `EmptyState`, still a list
      - pull-to-refresh → refetch, indicator on, cards kept, then new cards and indicator off; failed refresh keeps the cards; empty → populated
    - `src/__tests__/home-feed-flow-test.tsx` (2), real routes:
      - Home loads the feed
      - pressing a card → pathname `/discovery/news-41423`, segments `(app)/discovery/[id]`, `getPathnameWithParams()` without extra params, and the T09 placeholder shows `Item ID: news-41423`
  - **Mutation checks** (files restored byte-identical). 10 mutations, 9 caught. The tenth (error shown during Retry) was an *equivalent* mutation, so the redundant `&& !isFetching` was removed from the code instead.

    | Breakage | Tests failed |
    |---|---|
    | Retry does nothing | 2 |
    | pull does nothing | 3 |
    | no refresh indicator | 1 |
    | key from title | 1 |
    | loading replaces cards on refresh | 1 |
    | empty treated as loading | 2 |
    | favourite shown | 1 |
    | card press ignored | 2 |
    | `sourceId` instead of the discovery ID | 2 |
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → **667/667 (40 suites) in 3 consecutive runs, 0 console errors or warnings**
    - `npm run lint` → exit 0
    - `npx tsc --noEmit` → exit 0
    - `npx expo export --platform android` → exit 0 (3.3 MB, to a temp directory, then removed)
    - `npx expo-doctor` → 20/20
  - **Files:**
    - Created: `news-feed.tsx` and its test, `src/__tests__/home-feed-flow-test.tsx`.
    - Modified: `src/app/(app)/(tabs)/index.tsx`, the 3 router tests above, `CLAUDE.md`, `README.md`, `IMPLEMENTATION_PLAN.md`, `AI_USAGE.md`.
    - **Dependencies:** none.
  - **Limitations:**
    - A refresh failure while cards are shown is silent (the cards simply stay). The non-blocking notice is T36.
    - No offline cache yet, so a fresh offline launch shows the error state (as the plan expects); cached content comes in T35.
    - Only the first 20 articles (no infinite scroll; not in scope).
  - **Next task:** T25 (Home: APOD section and greeting). Its prerequisites (T22, T24) are COMPLETED, once the user's manual T24 check passes.

## T25 — Home screen: APOD section and user greeting
- **Status:** COMPLETED (2026-12-14) — automated checks pass; **manual Expo Go check pending (user)**
- **Objective:** Featured "Astronomy Picture of the Day" section at the top of Home + header greeting with the user's first name.
- **Prerequisites:** T16, T22, T24
- **Scope:** `features/discovery/components/apod-highlight.tsx` (own loading/error/retry, independent of news); greeting "Hello, Emily"; APOD tap → `/discovery/apod-<date>`.
- **Acceptance criteria:** If APOD fails, news still shows and the APOD section shows a compact error with retry; standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** See greeting and APOD (or graceful APOD error if NASA is down).
- **Expected outcome:** Richer Home; name-in-header requirement met.
- **Outcome (T25):**
  - **Home layout** (`src/app/(app)/(tabs)/index.tsx`). Everything above the news cards is `NewsFeed`'s `ListHeaderComponent`, so the screen scrolls as one:
    1. `Greeting`
    2. `ApodHighlight`
    3. the "Space news" heading
    - Both news and APOD presses go through `router.push({ pathname: '/discovery/[id]', params: { id: item.id } })` (`apod-YYYY-MM-DD` / `news-<id>`). The destination is still the T09 placeholder; Details is T26.
  - **Greeting** (`src/features/profile/components/greeting.tsx`):
    - `getGreeting(user)` → `Hello, <firstName trimmed>`, or just `Hello` when the name is missing, blank, non-string or there's no user.
    - Reads `selectCurrentUser` (restored offline from SecureStore), with no request. Shows only the first name, plus the tagline.
  - **`ApodHighlight`** (`src/features/discovery/components/apod-highlight.tsx`):
    - Its own `useGetRecentApodQuery({ days: APOD_HIGHLIGHT_DAYS /* 3 */ })`; shows `data[0]` (newest). A few days, so a skipped day or today's unpublished APOD still leaves a picture.
    - **Featured card:** one `button` labelled "Astronomy Picture of the Day[, video]: <title>. <date>", hint "Opens the details". It shows:
      - a 4:3 `DiscoveryImage` (placeholder for no image or a load error; play marker for videos, whose image is the still frame)
      - a meta line "date · Video" in `accent`
      - the title (3 lines), the summary (4 lines) and "Credit: …" (1 line)
    - **Compact states** (cards, so Home never blanks):
      - loading (spinner + text, `progressbar`)
      - error ("Couldn't load the picture of the day" + `toAppError` message + **Retry** → this query's `refetch` only; `alert` role)
      - empty `[]` ("No picture of the day yet" + **Check again**; not an error)
  - **`DiscoveryImage`** (`src/features/discovery/components/discovery-image.tsx`, new): the image, placeholder and video-marker block **extracted from `DiscoveryCard`** (same test IDs and behaviour; the 24 DiscoveryCard tests pass unchanged), now shared with the featured APOD. `SOURCE_ICONS` moved there too.
  - **Bug found and fixed during the task (T24 `NewsFeed` structure):**
    - T24 rendered loading/error in a different container from the `FlatList`, so `ListHeaderComponent` **remounted** whenever the news state changed. With APOD in the header, RTK Query re-requested the failed APOD query when it gained the new subscriber, so a news event triggered an APOD request (seen in a test: 2 APOD requests before Retry).
    - **Fix:** `NewsFeed` always renders one `FlatList`; loading, error and empty are its `ListEmptyComponent`, and the `RefreshControl` only appears once there's a result. As a side benefit, the news error/Retry scrolls with a tall header.
    - Regression guard: forcing a remount (a state-dependent `key`) fails the "APOD Retry refetches only APOD" test.
  - **Test-harness bug found and fixed:**
    - In router tests, clearing fake timers after a store dispatch deleted RTK's batched store notification. The singleton store's `autoBatchEnhancer` then stayed "notification queued", and the **next** test's screen stopped updating (the store said `rejected`, the screen kept "Loading").
    - `home-feed-flow-test.tsx`'s `afterEach` now runs `jest.runOnlyPendingTimersAsync()` inside `act` before `clearAllTimers()`.
  - **Also fixed:** `news-feed-test.tsx` (T24) left a never-settling request whose real 15 s timeout timer kept Jest alive ("did not exit one second after…"). Unanswered requests are now rejected in cleanup; the same pattern is used in the APOD test.
  - **Existing tests updated:** `session-validation-flow-test.tsx`'s `serve()` also answers the APOD URL offline without recording it (DummyJSON assertions unchanged). `home-feed-flow-test.tsx` was extended from 2 to 11 tests.
  - **New shared test helper:** `src/test-utils/home-fetch.ts`
    - `answerHomeRequests`, `isNewsListUrl`, `isApodListUrl`, `apodListResponseFor`, `apodDateFromUrl`, `jsonResponse`.
    - APOD entries are dated as the request's `date_to`, so they pass the window check whatever the (fake) clock says.
  - **New tests:**
    - `apod-highlight-test.tsx` (14):
      - loading; request URL (APOD Basic, `per_page=3`, no key); image entry (label, title, date, 4-line summary, credit, image URL); newest of several
      - video (label, "· Video", marker, still frame); placeholder for no image and after a load error; press → `apod-<date>`
      - 503 friendly error with no body; offline; unusable response; Retry spinner → featured; empty → notice → Check again
      - label without a date
    - `greeting-test.tsx` (9): the `getGreeting` table (name, trimming, blank, undefined, null, no user); heading shows only the first name; fallback without "undefined".
    - `home-feed-flow-test.tsx` (11, real routes):
      - header order (greeting → APOD → news); blank first name; news shown while APOD is pending
      - news → `/discovery/news-41423`; APOD → `/discovery/apod-<date>` (ID only)
      - APOD fails → news shown; news fails → APOD shown
      - APOD Retry → only APOD refetched (`[1,1]→[1,2]`); news Retry → only news (`[2,1]`); pull-to-refresh → only news
      - all offline → both errors and both Retry buttons
  - **Mutation checks** (files restored byte-identical). 10 of 10 caught:

    | Breakage | Tests failed |
    |---|---|
    | header remount (the bug above) | 1 |
    | APOD Retry / Check again does nothing | 3 |
    | oldest APOD featured | 1 |
    | empty response not handled | 1 |
    | APOD press ignored | 2 |
    | video not indicated | 1 |
    | error not an alert | 4 |
    | APOD section missing | 9 |
    | `sourceId` instead of the discovery ID | 2 |
    | no name fallback | 8 |
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → **699/699 (42 suites) in 3 consecutive runs, 0 console errors or warnings, 0 open-handle warnings**
    - `npm run lint` → exit 0
    - `npx tsc --noEmit` → exit 0
    - `npx expo export --platform android` → exit 0 (3.3 MB, to a temp directory, then removed)
    - `npx expo-doctor` → 20/20
  - **Files:**
    - Created: `apod-highlight.tsx`, `discovery-image.tsx`, `greeting.tsx`, `src/test-utils/home-fetch.ts`, `apod-highlight-test.tsx`, `greeting-test.tsx`.
    - Modified: `src/app/(app)/(tabs)/index.tsx`, `discovery-card.tsx` (uses `DiscoveryImage`), `news-feed.tsx` (one FlatList), `news-feed-test.tsx` (no open handle), `home-feed-flow-test.tsx`, `session-validation-flow-test.tsx`, `CLAUDE.md`, `README.md`, `IMPLEMENTATION_PLAN.md`, `AI_USAGE.md`.
    - **Dependencies:** none. The T21/T22 endpoints are unchanged.
  - **Limitations:**
    - Pull-to-refresh refreshes only the news, as specified; APOD refreshes via its Retry / Check again, or on its next mount.
    - No offline cache yet (T35). The HTTP-cache effect from the T24 investigation also applies to APOD (`Cache-Control: max-age=60`).
    - Real layout, image loading and scrolling must be checked on a device.
  - **Next task:** T26 (Details screen). Its prerequisites (T21, T22, T23) are COMPLETED, once the user's manual T25 check passes.

## T26 — Details screen
- **Status:** COMPLETED (2026-12-14) — automated checks pass; **manual Expo Go check pending (user)**
- **Objective:** Details screen that receives only `id`, resolves the item and displays it.
- **Prerequisites:** T24, T25
- **Scope:** `(app)/discovery/[id].tsx` + `features/discovery/components/discovery-details.tsx`; `parseDiscoveryId`; resolve from RTK Query cache, else fetch (`getNewsArticle` / `getApodByDate`); large image, title, date, source, full text/explanation, credit, "Read full article"/"Open on NASA" via `expo-web-browser`; loading/error/not-found states; invalid ID → not-found state.
- **Technical considerations:** Offline lookup (feed cache, favourites) is added in T34 — design the resolver hook so it can be extended there.
- **Acceptance criteria:** Works for news and APOD IDs; invalid ID handled; standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** Tap any card → full details; tap "Read full article" → in-app browser.
- **Expected outcome:** Details requirement (minus favourite toggle).
- **Outcome (T26):**
  - **Route:** `src/app/(app)/discovery/[id].tsx`. The T26 prompt said `src/app/discovery/[id].tsx`, but the real route is inside the `(app)` group, so that file was updated.
    - It stays thin: `useLocalSearchParams<'/discovery/[id]'>()` → `useDiscoveryItem(id)` → `<DiscoveryItemView state onBack />`.
    - `onBack` uses `router.back()`, or `router.replace('/')` when nothing is underneath. The stack header's back button is always there.
  - **Resolver** `src/features/discovery/hooks/use-discovery-item.ts` → `DiscoveryItemState` (`loading | ready{item, origin: 'cache'|'request'} | not-found{reason, retry?} | error{AppError, retry}`):
    1. `parseDiscoveryId` (the only parser). Malformed IDs → `not-found: invalid-id` with **no request**.
    2. `selectLocalDiscoveryItem(state, parsed)` → `selectCachedDiscoveryItem`: searches **every** cached `getNewsArticles` / `getRecentApod` entry (`util.selectCachedArgsForQuery`, whatever `limit`/`days` Home used). **T34 adds the offline feed cache and favourites in `selectLocalDiscoveryItem`**; the screen doesn't change.
    3. Otherwise `useGetNewsArticleQuery(sourceId)` / `useGetApodByDateQuery(date)`, each skipped (`skipToken`) unless needed, so only the relevant request runs.
    - Results come from `currentData` (never `data`), so a new route ID never shows the previous item. `DiscoveryDetails` is also keyed by item ID.
    - **Failures:**
      - 404 → `not-found: missing`.
      - The endpoint's own `invalidId`/`invalidDate` (e.g. `apod-2095-01-01`, which parses but can't be a `YYMMDD` code) → `invalid-id`.
      - `invalid-response` (date/ID mismatch, malformed body) → `not-found: unusable` **with Try again**.
      - Everything else (offline, timeout, 5xx, 429) stays a retryable `error`. Retry calls only that item query's `refetch`.
    - A typing bridge: `RootState['api']` is typed from the tag-less `baseApi`, so `select(args)(state)` uses a documented `as unknown as` cast to the endpoint's state type (same runtime object).
  - **`DiscoveryDetails`** (`components/discovery-details.tsx`), presentational:
    - `DiscoveryImage`, 16:9 for news and 4:3 for APOD. Placeholder for a missing/broken image; videos show the still frame + play marker + a note, never the page URL.
    - Source line ("News · NASA" / "APOD" / "APOD video"), title (`title`, header role, no line limit), date, credit ("By <authors>" / "Credit: …"), the full summary/explanation (no `numberOfLines`), or "No summary is available…".
    - **"Read full article" / "Open on NASA"** `Button` with the hint "Opens <host> in the in-app browser"; shown only for a safe URL, otherwise "No web page is available for this item."
    - Rendered in `Screen scrollable`; T28 adds the favourite action here.
  - **`DiscoveryItemView`** (`components/discovery-item-view.tsx`), the per-state screen body:
    - `LoadingState` "Loading details…"
    - `ErrorState` "Couldn't load this item" + `toAppError` message + Retry
    - `EmptyState` "Content not found" with a reason-specific message and Go back (`invalid-id`/`missing`) or Try again (`unusable`)
  - **In-app browser** (`src/services/browser.ts`, the only importer of `expo-web-browser`, already installed at ~58.1.0; SDK 58 docs checked):
    - `isSafeExternalUrl`: absolute `https://` with a host, with no whitespace or control characters (so no `http:`, `javascript:`, `file:`, `intent:`, `data:`, relative or protocol-relative URLs).
    - `openExternalUrl(url, colors)` → `'opened' | 'invalid' | 'failed'`. It never throws: a rejection or `locked` → `failed`, and iOS `cancel`/`dismiss` count as opened.
    - Uses `toolbarColor: surface`, `controlsColor: primary`, `dismissButtonStyle: 'close'`.
    - On failure the screen shows "Couldn't open the page. Please try again." (`alert`) and never claims success. URLs come only from the normalised item, never from route params.
    - News `externalUrl` may be `http:` (the T20 normaliser allows it); such links get no button. Not changed in T20.
  - **Tests (96 new; 795 total):**
    - `src/services/__tests__/browser-test.ts` (31): safe/unsafe URL table; opened; iOS cancel/dismiss; locked → failed; rejection → failed; unsafe URLs never reach the browser.
    - `src/features/discovery/hooks/__tests__/use-discovery-item-test.tsx` (37):
      - 16 invalid IDs with no request, plus `apod-2095-01-01`
      - cache hits for news (any `limit`) and APOD with no item request; the other source's list isn't used
      - item requests for news (`/articles/41423/`) and APOD (`/apod-basic/261213`); loading in flight
      - 404 → missing for both sources; offline/500/503/429 → error (never not-found)
      - Retry refetches only the item URL; mismatches (other article, other date, malformed) → unusable + retry
      - ID changes: loading rather than the old item; valid → invalid with no request; news → APOD
    - `src/features/discovery/components/__tests__/discovery-details-test.tsx` (21):
      - news and APOD content; full untruncated summary and title; image
      - "Read full article" / "Open on NASA" call `openBrowserAsync` with the exact URL and options
      - video still frame + note, never the page URL; placeholder for no image and after a load error; missing optional fields
      - no button for null/http/javascript/intent URLs; a browser rejection shows the error without crashing; locked → error, cleared after a successful retry
      - screen states: scrollable ready view, loading, error + Retry, not-found Go back ×2, unusable Try again
    - `src/__tests__/details-flow-test.tsx` (7, real routes): loading then content; offline → error (not "not found") and Retry refetches only the article (news list and APOD counts unchanged); genuine 404 → not found with no Retry; 3 invalid deep links with no item request; Go back → Home.
    - **Updated:**
      - `home-feed-flow-test.tsx`: news/APOD presses now assert the real Details content, served from the cache with no per-item request.
      - `navigation-test.tsx`: the deep link uses `news-41423` and asserts the article heading. Its `afterEach` now flushes RTK's batched notification (CLAUDE.md §3.11), and it uses the shared `answerHomeRequests`.
  - **Mutation checks** (files restored byte-identical). 10 of 10 caught:

    | Breakage | Tests failed |
    |---|---|
    | cache ignored | 5 |
    | `data` instead of `currentData` (stale item) | 1 |
    | 404 not mapped to not-found | 3 |
    | network errors shown as not-found | 6 |
    | mismatch shown as a plain error | 3 |
    | APOD resolved through the news query | 6 |
    | `http:` allowed | 3 |
    | locked treated as opened | 2 |
    | browser failure hidden | 2 |
    | unsafe URL gets a button | 3 |

    One sed mutation first matched nothing and only changed line endings, which looked like a "survivor". It was redone with a pattern that really changed the regex.
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → **795/795 (46 suites) in 3 consecutive runs, 0 console errors or warnings, 0 open-handle warnings**
    - `npm run lint` → exit 0
    - `npx tsc --noEmit` → exit 0
    - `npx expo export --platform android` → exit 0 (3.4 MB, to a temp directory, then removed)
    - `npx expo-doctor` → 20/20
  - **Files:**
    - Created: `src/services/browser.ts`, `src/features/discovery/hooks/use-discovery-item.ts`, `components/discovery-details.tsx`, `components/discovery-item-view.tsx`, plus the 4 test files above.
    - Modified: `src/app/(app)/discovery/[id].tsx`, `navigation-test.tsx`, `home-feed-flow-test.tsx`, `CLAUDE.md`, `README.md`, `IMPLEMENTATION_PLAN.md`, `AI_USAGE.md`.
    - **Dependencies:** none (`expo-web-browser` was already installed). The T21/T22 endpoints are unchanged.
  - **Limitations:**
    - No favourite action yet (T28).
    - No offline sources yet (T34): offline, an item that isn't in the in-memory cache shows the network error with Retry.
    - The Details header title is the generic "Details".
    - The browser, its colours and real scrolling must be checked on a device.
  - **Next task:** T27 (Favourites state and persistence). Its prerequisites are listed in its section below.

## T27 — Favourites state and persistence
- **Status:** COMPLETED (2026-12-14) — automated checks pass (visible behaviour checked in T28/T29)
- **Objective:** Favourites slice storing `DiscoveryItem` snapshots per user, persisted to AsyncStorage.
- **Prerequisites:** T15, T20
- **Scope:** `npx expo install @react-native-async-storage/async-storage`; `services/storage/local-storage.ts` (typed JSON get/set/remove with safe parse); `features/favourites/favourites-slice.ts` (`toggleFavourite`, `removeFavourite`, `hydrated`), selectors (`selectIsFavourite(id)`, `selectFavourites` sorted by savedAt); listener middleware saves to `orbitly.favourites.v1.<userId>` on change; hydrate after sign-in/restore. Tests: reducer add/remove/toggle, persistence called with correct key, corrupt storage → empty list.
- **Acceptance criteria:** Tests pass; standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** Verified in T28/T29.
- **Expected outcome:** Meaningful test #3 (favourites logic).
- **Outcome (T27):**
  - **Dependency:** `npx expo install @react-native-async-storage/async-storage` → **2.2.0**, the exact version in Expo SDK 58's `bundledNativeModules.json`. Installed into `dependencies`; no config plugin. Included in Expo Go.
  - **Jest:** new global setup file `test/jest-setup.ts` (`package.json` → `jest.setupFiles`).
    - It registers AsyncStorage's official in-memory mock (`@react-native-async-storage/async-storage/jest/async-storage-mock`).
    - Checked in jest-config: project `setupFiles` are **concatenated** with jest-expo's, not replaced.
    - Needed because every real store now loads AsyncStorage through the persistence listener.
  - **`src/services/storage/local-storage.ts`** (the only AsyncStorage importer):
    - `readJson(key, parse)` → `{status: 'found', value} | 'missing' | 'invalid' | 'error'`. `parse` validates untrusted data; bad JSON → `invalid`; a storage exception → `error`.
    - `writeJson(key, value)` / `removeItem(key)` → `boolean`.
    - Never throws or logs. Documented: never secrets.
  - **`src/features/favourites/`:**
    - `types.ts`: `FavouriteEntry { item: DiscoveryItem; savedAt: ISO string }`.
    - `favourites-slice.ts`: state `{ userId, hydrated, persistable, hydrationRequestId, entries: Record<discoveryId, FavouriteEntry> }`.
      - **Actions:** `toggleFavourite(item, savedAt?)` (`prepare` stamps `savedAt`; adds the full snapshot or removes it), `removeFavourite(id)` (no-op if not saved), and, for the listener only, `favouritesHydrationStarted`, `favouritesHydrated` and `favouritesReset`.
      - **Rules:** entries are keyed by canonical ID, so no duplicates. Changes are ignored before hydration or with a non-canonical ID. `savedAt` never changes while an item stays saved; duplicate stored IDs keep the oldest `savedAt`. A hydration result is ignored unless its `userId` and `requestId` are the latest.
      - **Selectors:** `selectFavourites` (items, newest `savedAt` first, ties by ID, memoised), `selectFavouriteEntries`, `selectIsFavourite(id)`, and `selectFavouritesHydrated` (hydrated **and** owner = signed-in user). All are safe (empty/false) before hydration.
    - `favourites-storage.ts`: `favouritesStorageKey(userId)` → `orbitly.favourites.v1.<id>` (positive integer DummyJSON ID only). `parseStoredFavourites` turns a non-array into `null` (corrupt), drops invalid entries, and rebuilds each item from known fields only (ID/source/sourceId must agree, HTTPS-or-null image, known media type, valid `savedAt`).
    - `favourites-persistence.ts`: `startFavouritesPersistence(startListening)`, registered in `setupStore` on a new per-store **listener middleware** (prepended).
      - **Hydration** runs whenever the signed-in user ID ≠ the favourites' owner. That covers sign-in, session restore, user switch, sign-out (→ `favouritesReset`, memory only) and a store created with a preloaded user (`setupStore` dispatches a no-op `store/initialised`).
        - A token refresh keeps the same ID, so nothing reloads.
        - Read results: `missing`/`invalid` → empty and writable. `error` → empty in memory, `persistable: false` (the possibly intact list is never overwritten this session); the next sign-in reads again.
      - **Writes** happen after `toggleFavourite`/`removeFavourite` only when the entries actually changed, the list is hydrated and persistable, and the owner is the signed-in user. The snapshot is taken when the write is queued.
      - **Race protection:**
        - Stale reads: `cancelActiveListeners` + `listenerApi.pause`, **plus** the reducer's user/request-ID guard (defence in depth).
        - **Per-key storage queue:** operations on one key run in order. A queued write is skipped if a newer write for the same key is behind it (an older write can't land after a newer one). A read waits for that key's pending writes. Different users' keys never wait for each other.
      - **Logout never deletes stored favourites (D9).**
  - **Store:** `favourites` added to `rootReducer`; `setupStore` creates `createListenerMiddleware()` per store. The RTK Query and auth setup is unchanged.
  - **Design correction during the task:** the first version used **one** storage queue per store, so user B's hydration waited behind user A's slow read or pending write. Two race tests exposed it (they hung until A's call finished). Ordering only matters per key, so the queue is now per key.
  - **Tests (60 new; 855 total):**
    - `local-storage-test.ts` (13): found, missing, invalid JSON / parser-rejected / wrong shape / empty string, storage error; write JSON + key; unserialisable value; write failure; remove by key (others kept), missing key, failure.
      - The official mock reports a stored `''` as missing, so that case stubs `getItem` directly.
    - `favourites-slice-test.ts` (23):
      - add with full snapshot; auto `savedAt`; remove; toggle off; no duplicates; `savedAt` kept; hydration dedupe keeps the original
      - safe remove (same state object); ignored before hydration, when signed out and for non-canonical IDs
      - stale hydration ignored; user isolation; reset
      - selectors: newest first, memoised, `selectIsFavourite` incl. `constructor`, safe before hydration, owner-only hydrated
      - storage key; snapshot round-trip; corrupt → `null`; invalid entries dropped; unknown fields stripped
    - `favourites-persistence-test.ts` (24), real stores:
      - hydrate after sign-in, `restoreSession.fulfilled` and a preloaded store; empty user; no writes during hydration; corrupt → replaced on the next change; token refresh doesn't reload
      - writes to the user's key; removals persisted; no write without a change; signed out → ignored, no write; a write failure keeps the state and the next change saves all
      - logout keeps storage and restores on re-login; the **real `logOut()` thunk** clears SecureStore but keeps favourites; users isolated; direct user switch
      - stale read (user switch, logout) ignored; a slow older write can't overwrite a newer one; rapid changes collapse (≤2 writes) to the newest list; a write pending at logout saves to that user's key only; re-login waits for the pending write
      - unreadable storage → usable in memory, never overwritten, recovered on the next sign-in
    - `store-test.ts` updated: root keys now include `favourites`, plus its initial state.
  - **Mutation checks** (files restored byte-identical), caught:

    | Breakage | Tests failed |
    |---|---|
    | `persistable` guard removed | 1 |
    | write without a change | 1 |
    | superseded writes kept | 1 |
    | read not waiting for writes | 1 |
    | no reset on sign-out | 5 |
    | read error treated as writable | 1 |
    | reducer request guard removed | 1 |
    | **both** stale-read guards removed | 1 |
    | changes allowed before hydration | 2 |
    | oldest first | 5 |
    | duplicate keeps the later `savedAt` | 1 |
    | stored items not validated | 1 |
    | corrupt JSON throws | 3 |

    Removing **only** the listener cancellation fails nothing, as expected: the reducer guard alone still rejects stale reads (deliberate defence in depth).
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → **855/855 (49 suites) in 3 consecutive runs, 0 console errors or warnings, 0 open-handle warnings**
    - `npm run lint` → exit 0
    - `npx tsc --noEmit` → exit 0
    - `npx expo export --platform android` → exit 0 (3.5 MB, to a temp directory, then removed)
    - `npx expo-doctor` → 20/20
    - **Cold-cache note:** right after the install, a full run with an empty Jest transform cache (`npx jest --clearCache`) had 3 tests exceed the 15 s test timeout in `screen-test`, `login-form-test` and `discovery-details-test` (suites took 23–97 s to transform and load in parallel; no assertion failures or logs). Every warm run passed. This is the cold-run slowness first seen in T14a, not a favourites behaviour issue.
  - **Files:**
    - Created: `src/services/storage/local-storage.ts`, `src/features/favourites/{types,favourites-slice,favourites-storage,favourites-persistence}.ts`, `test/jest-setup.ts`, 3 test files.
    - Modified: `src/store/index.ts`, `src/store/__tests__/store-test.ts`, `package.json` (dependency + `jest.setupFiles`), `package-lock.json`, `CLAUDE.md`, `README.md`, `IMPLEMENTATION_PLAN.md`, `AI_USAGE.md`.
  - **Limitations:**
    - Changes made while hydration is pending are ignored. T28 must disable the favourite control until `selectFavouritesHydrated`.
    - After a read **error**, favourites aren't saved for that session (by design).
    - No UI yet (T28/T29).
  - **Next task:** T28 (Favourite toggle on Details + cards). Prerequisites: T23, T26, T27, all COMPLETED.

## T28 — Favourite toggle (Details + cards)
- **Status:** COMPLETED (2026-12-14) — automated checks pass; **manual Expo Go check pending (user)**
- **Objective:** Heart toggle in the Details header/body and on cards.
- **Prerequisites:** T26, T27
- **Scope:** `features/favourites/components/favourite-button.tsx` (IconButton, `heart` filled/outline via colour, accessibility state `selected`); use in Details and DiscoveryCard.
- **Acceptance criteria:** Toggling updates immediately everywhere; persists after restart; standard checks pass.
- **Checks:** standard checks; RNTL test for the button.
- **Manual verification:** Favourite an item on Details → heart filled → back to Home → card shows it; restart app → still favourited.
- **Expected outcome:** Favourite toggle requirement met.
- **Outcome (T28):**
  - **`FavouriteButton`** (`src/features/favourites/components/favourite-button.tsx`): `{ item: DiscoveryItem, appearance?: 'plain' | 'overlay', style?, testID? = 'favourite-button' }`. Built on `IconButton`, using only T27's `selectIsFavourite`, `selectFavouritesHydrated` and `toggleFavourite`.
    - **Not saved:** outline Feather `heart` (`textSecondary` plain; `text` on an `overlay` backdrop over images).
    - **Saved:** the heart (`onPrimary`) on a filled `primary` circle, since Feather has no filled heart. Contrast: `onPrimary` on `primary` is 5.94:1.
    - **Label:** `Add "<title>" to favourites` / `Remove "<title>" from favourites`. `accessibilityState.selected` matches. ≥ 48 dp.
    - **Until the signed-in user's favourites are hydrated:** disabled (dimmed `Opacity.disabled`, announced as disabled, hint "Your favourites are still loading"), so a tap is never silently dropped.
  - **`IconButton`** gained an optional `selected` prop (backward compatible): it adds `accessibilityState.selected` and the filled `primary` circle (applied after `style`, so a backdrop never hides the selected look). Without it, buttons are unchanged and announce no selected state. Its `style` doc now also allows a backdrop colour.
  - **`DiscoveryCard`:**
    - The `isFavourite` **prop was removed**. The card reads `selectIsFavourite` itself, so the label ("… In favourites") and the heart can't disagree.
    - It now renders an outer `View` (receiving `style`) with **two sibling controls**: the card `Pressable` (Details, unchanged label/hint/48 dp) and `FavouriteButton appearance="overlay"` absolutely positioned over the image's top-right corner (`Spacing.two`). The heart is **not inside** the card button.
    - The old decorative heart icon was removed. `NewsFeed` dropped its `isFavourite={false}`.
  - **Details:** `DiscoveryDetails` shows `FavouriteButton` (plain) beside the title (`titleRow`: title block `flex: 1` + button), acting on the resolved item. It only renders for a resolved item, so loading, error and not-found show no heart.
  - **Not changed:** T27 slice, storage and persistence (no defect found); APOD highlight (not a DiscoveryCard; its Details screen has the heart).
  - **Tests (31 new; 886 total):**
    - `favourite-button-test.tsx` (15), real store + T27 listener:
      - per news and APOD: outline + "Add", saves the full item + selected fill + "Remove", removes again, ≥ 48 dp, persisted under `orbitly.favourites.v1.1`
      - disabled/dimmed/hinted while the read is pending, a press does nothing, then enabled and selected from storage; disabled when signed out
      - overlay backdrop vs filled; several buttons for one item stay in sync; the label helper
    - `icon-button-test.tsx` (+4): no selected state by default; `selected` true/false announced and filled; fill wins over a backdrop.
    - `discovery-card-test.tsx`, rewritten favourite section (6): unsaved/saved heart and card labels; the heart toggles without `onPress`; follows store changes; heart not inside the card button (2 buttons, 48 dp); overlay backdrop. The other card tests now use a real store, and the "card button" is addressed by test ID.
    - `discovery-details-test.tsx` (+5): heart works for news and APOD beside the title (no browser call); no heart in the loading, error and not-found states. Renders wrapped in a signed-in store.
    - `news-feed-test.tsx`: "no heart yet" → every card has an unselected heart.
    - `src/__tests__/favourites-flow-test.tsx` (4, real routes):
      - Details toggle selects the Home card's heart (and the "In favourites" label) immediately, checked with Home still mounted under Details, and stored
      - Home heart toggles **without navigating**, Details agrees, and removing in Details clears Home and storage
      - APOD favourited from Details and stored as `apod-<date>`
      - user switch shows nothing for Michael; Emily's favourite returns after re-login; keys stay separate
  - **Mutation checks** (files restored byte-identical). 10 of 10 caught:

    | Breakage | Tests failed |
    |---|---|
    | enabled before hydration | 2 |
    | selected not announced | 14 |
    | label never changes | 6 |
    | press does nothing | 13 |
    | no backdrop over images | 2 |
    | **heart nested inside the card pressable** | 1 |
    | card label ignores favourite state | 4 |
    | no heart on Details | 5 |
    | `IconButton` ignores `selected` | 15 |
    | backdrop overrides the selected fill | 1 |
  - **Test-harness lesson (documented in CLAUDE.md):** in `renderRouter` (fake timers) tests, `waitFor(async () => … await storage …)` caused "overlapping act()" errors that broke the following tests in the file; each test passed alone. Use a `settle()` step (`act` + `jest.runOnlyPendingTimersAsync()`), then read storage. Two first guesses (`router.back()`, then a sync `act`) were wrong and reverted.
  - **Checks (actual results):**
    - `npm test -- --watchAll=false` → **886/886 (51 suites) in 3 consecutive runs, 0 console errors or warnings, 0 open-handle warnings**
    - `npm run lint` → exit 0
    - `npx tsc --noEmit` → exit 0
    - `npx expo export --platform android` → exit 0 (3.5 MB)
    - `npx expo-doctor` → 20/20
  - **Files:**
    - Created: `favourite-button.tsx`, `favourite-button-test.tsx`, `src/__tests__/favourites-flow-test.tsx`.
    - Modified: `src/components/ui/icon-button.tsx` (+test), `discovery-card.tsx`, `discovery-details.tsx`, `news-feed.tsx`, `discovery-card-test.tsx`, `discovery-details-test.tsx`, `news-feed-test.tsx`, `CLAUDE.md`, `README.md`, `IMPLEMENTATION_PLAN.md`, `AI_USAGE.md`.
    - **Dependencies:** none.
  - **Limitations:**
    - The heart's position over images and its look on real pictures must be checked on a device.
    - The featured APOD card on Home has no heart (use its Details).
    - Before hydration the button is disabled; on a slow device this is visible briefly after launch.
  - **Next task:** T29 (Favourites tab screen). Its prerequisites (T23, T27) are COMPLETED, and T28 provides the heart for removal.

## T29 — Favourites tab screen
- **Status:** COMPLETED (2026-12-14) — automated checks pass; manual check on a device REQUIRED
- **Objective:** List saved favourites with empty state and removal.
- **Prerequisites:** T28
- **Scope:** `(app)/(tabs)/favourites.tsx` using DiscoveryCard; empty state with "Explore" action → Home; tap → Details.
- **Acceptance criteria:** Shows favourites from store (no network); removal updates list; standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** Favourite 2 items → Favourites tab lists them → unfavourite one → disappears; empty state when none.
- **Expected outcome:** Favourites requirements met (offline guarantee completed in Phase 5).
- **Outcome (T29):**
  - **`src/features/favourites/components/favourites-list.tsx` (new):** `FavouritesList({ onPressItem, onExplore, testID? })`.
    - Reads only `selectFavourites` (newest saved first), `selectFavouritesHydrated` and the new `selectFavouritesReadFailed`. No RTK Query, no `fetch`, so it works offline.
    - One `FlatList` (keys = canonical discovery IDs) with `DiscoveryCard`s and a "N saved items · newest first" caption.
    - States: not hydrated → `LoadingState` ("Loading your favourites…"), never "No favourites yet"; hydrated and empty → `EmptyState` (heart, "No favourites yet", "Explore space news and astronomy pictures, then save the ones you love.", **Explore**); stored list unreadable (T27 `persistable: false`) → "Couldn’t load your favourites" + Explore.
    - Removal is the card's own `FavouriteButton` (T28): the selector drops the item at once; no separate remove logic.
  - **Route `(app)/(tabs)/favourites.tsx`:** thin; Details via `router.push({ pathname: '/discovery/[id]', params: { id } })`, Explore via `router.navigate('/')` (the tabs' `index` route = Home tab; Expo Router navigation docs checked).
  - **`favourites-slice.ts`:** one additive selector, `selectFavouritesReadFailed` (hydrated for the signed-in owner and not persistable). T27 storage format, key and persistence are unchanged.
  - **Tests (24 new; 910 total, 53 suites):**
    - `favourites-list-test.tsx` (18): empty after hydration; a news item; an APOD item; both, newest saved first and in selector order; a new save goes to the top; hearts selected; removal immediate with order kept; last removal → empty state; removal persisted; card press → `onPressItem`; heart press never does; Explore; loading (not empty) before hydration, then the list; storage read error; user switch shows only that user's list, and nothing of the previous user while the next loads; no `fetch` and no RTK Query entry while the network is unavailable.
    - `src/__tests__/favourites-tab-flow-test.tsx` (5, real router): list without any request; card → `/discovery/news-41423`; heart removes in place without navigating; Explore → `/` with Home's cards; last removal → empty state.
    - `favourites-slice-test.ts` (+1): `selectFavouritesReadFailed`.
    - `navigation-test.tsx`: "switches tabs" asserted the T09 placeholder text; it now expects the real empty state ("No favourites yet").
    - Mutation checks: 6 deliberate breakages (no loading gate, reversed order, APOD filtered out, read error ignored, Explore a no-op, Explore to `/profile`) were each caught.
  - **Checks:**
    - `npm test -- --watchAll=false` → **910/910 (53 suites)** in 2 consecutive clean runs (~20 s), 0 console errors/warnings, 0 open-handle warnings. An earlier run on a heavily loaded machine (`expo start` also running; suites took 64–112 s) timed out in 10 router suites at 15 s; it passed unchanged once the load dropped. The one real failure in that run was the placeholder assertion above.
    - `npm run lint` → exit 0; `npx tsc --noEmit` → exit 0 (one error, `ListHeaderComponent={null}`, fixed to `undefined` first); `npx expo export --platform android` → exit 0 (3.5 MB Hermes bundle, written to a scratch folder); `npx expo-doctor` → 20/20.
  - **No dependencies added.**
  - **Limitations:** Details doesn't yet look up favourites (T34), so opening a favourite **offline** shows Details' retryable error; the list itself works offline. The Phase 4 summary row at the top of this file was left unchanged (only this section was edited).

---

# Phase 5 — Offline-first (mandatory twist)

## T30 — Connectivity monitoring
- **Status:** COMPLETED (2026-12-14) — automated checks pass; manual verification NONE (no UI yet; checked on a device with the banner in T31)
- **Objective:** Track online/offline status in Redux via NetInfo.
- **Prerequisites:** T08
- **Scope:** `npx expo install @react-native-community/netinfo`; `features/offline/connectivity-slice.ts` (`isOnline: boolean | null`); `connectivity-listener.ts` subscribing with `NetInfo.addEventListener` at app start (unsubscribe on teardown); `useIsOnline()` hook. Tests for the state-mapping function (`isConnected`/`isInternetReachable` → online/offline/unknown).
- **Acceptance criteria:** Tests pass; standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** Verified with the banner in T31.
- **Expected outcome:** Reliable connectivity signal.
- **Outcome (T30):**
  - **Dependency:** `@react-native-community/netinfo` **12.0.1** via `npx expo install` (the SDK 58 docs' recommended version; "Included in Expo Go"). No config plugin; `app.json` unchanged.
  - **`src/features/offline/connectivity-slice.ts` (new):** `{ isOnline: boolean | null }`, initial `null`; `connectivityChanged(boolean | null)`; `selectIsOnline`; pure `toIsOnline({ isConnected, isInternetReachable })`: either explicit `false` → offline, both `true` → online, anything else (incl. `true`/`null` = Wi-Fi with reachability not yet known) → unknown. Added to `rootReducer` as `connectivity`.
  - **`src/features/offline/connectivity-listener.ts` (new):** `startConnectivityListener(dispatch)` subscribes with `NetInfo.addEventListener`, dispatches only the mapped value, returns an idempotent unsubscribe. An `active` flag drops events after cleanup, because NetInfo's first event can arrive through `latest().then(handler)`, which removal doesn't cancel (verified in the installed source). No polling, timers or requests. `useConnectivityMonitoring()` wraps it in a `useEffect` keyed on the store's `dispatch` (a replaced store moves the subscription; unmount removes it).
  - **Root layout:** `RootNavigator` calls `useConnectivityMonitoring()` once, before the restore effect; auth restore, session validation, splash and navigation are unchanged.
  - **`src/features/offline/use-is-online.ts` (new):** `useIsOnline()` → `useAppSelector(selectIsOnline)`; no NetInfo access, no local state.
  - **Test setup:** `test/jest-setup.ts` mocks NetInfo globally with its official Jest mock (the root layout subscribes in every router test; the mock never emits, so existing tests see `null`).
  - **Tests (36 new; 946 total, 57 suites):**
    - `connectivity-slice-test.ts` (20): every row of the decision table plus absent `isInternetReachable`; initial `null`; `connectivityChanged(true/false/null)` from every state; selector on the real store; other slices untouched.
    - `connectivity-listener-test.tsx` (10): initial event, mapping of a sequence of updates, only the mapped value dispatched, unsubscribe stops updates, a late initial event after cleanup ignored, idempotent cleanup, start→stop→start leaves one subscription, only the given store receives events; the hook subscribes once across re-renders, unsubscribes on unmount, and moves to a replaced store.
    - `use-is-online-test.tsx` (4): `null` initially, follows `connectivityChanged`, preloaded state, never subscribes to NetInfo.
    - `src/__tests__/connectivity-monitoring-flow-test.tsx` (2, real router): one subscription at launch, `null` until reported, updates without affecting auth or route; unsubscribed when the root unmounts.
    - `store-test.ts`: the exact slice-key list now includes `connectivity`, and its initial state is asserted.
    - Mutation check: removing the `active` guard fails the late-event test.
  - **Checks (actual):** `npm test -- --watchAll=false` → **946/946, 57 suites** (~54 s). The first run of the new router suite alone timed out once on a cold transform cache (92 s suite) and passed warm (11 s), as CLAUDE.md §3.11 describes. `npm run lint` → exit 0 (two `react/display-name` errors in new test wrappers fixed first). `npx tsc --noEmit` → exit 0. `npx expo export --platform android` → exit 0 (3.5 MB Hermes bundle, scratch folder). `npx expo-doctor` → 20/20.
  - **Limitations:** no UI yet; real-device behaviour is checked in T31. iOS doesn't deliver NetInfo events while the app is in the background (NetInfo README); the next foreground event updates the state.

## T31 — Offline banner
- **Status:** COMPLETED (2026-12-14) — automated checks pass; manual check on a device REQUIRED
- **Objective:** Visible banner when offline ("You're offline — showing saved content").
- **Prerequisites:** T30, T07
- **Scope:** `features/offline/components/offline-banner.tsx` (warning colour token, `wifi-off` icon, `accessibilityLiveRegion="polite"` / `accessibilityRole="alert"`); shown in the `(app)` layout above content on all tabs. RNTL test: renders only when offline.
- **Acceptance criteria:** Banner appears/disappears with connectivity; test passes; standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** Toggle airplane mode → banner appears within a few seconds → turn off → banner disappears.
- **Expected outcome:** Offline requirement 3 met.
- **Outcome (T31):**
  - **`src/features/offline/components/offline-banner.tsx` (new):** `OfflineBanner({ testID? = 'offline-banner' })` reads `useIsOnline()` and renders only for `false`; `true` and `null` render nothing (no space). Exported `OFFLINE_BANNER_MESSAGE` = "You're offline — showing saved content".
    - Styling: `SafeAreaView` (`top`/`left`/`right` edges) on `surfaceElevated` with a `warning` bottom border (`BorderWidth.default`); a row centred at `MaxContentWidth` with `Spacing.three`/`Spacing.two` padding, a 20 dp `wifi-off` `Icon` and `label` text, both `warning` (≥ 4.5:1 on `surfaceElevated` per the palette contract). No new colours.
    - Accessibility: one `accessible` view, `accessibilityRole="alert"`, `accessibilityLiveRegion="polite"`, label = message; the icon is decorative (not announced separately). iOS has no live regions, so the banner calls `AccessibilityInfo.announceForAccessibility(message)` once each time it appears.
  - **`src/app/(app)/_layout.tsx`:** `OfflineBanner` above the existing `(app)` Stack (same screens and options), inside a themed `flex: 1` View, so it appears on Home, Favourites, Profile and Details and never overlays content or the tab bar. The Stack is wrapped in an always-mounted nested `SafeAreaProvider`: react-native-safe-area-context 5.11.1 computes a provider's insets from its own frame (Android `getSafeAreaInsets` overlap, iOS `safeAreaInsets`; checked in the installed source), so headers and screens under a visible banner don't add the status-bar inset a second time, and nothing remounts when the banner toggles.
  - Auth, navigation structure, tabs, T30 mapping/listener, RTK Query and API endpoints unchanged.
  - **Tests (13 new; 959 total, 59 suites):**
    - `offline-banner-test.tsx` (7): exact message offline; nothing (empty tree) online and unknown; `warning` text/icon/border on `surfaceElevated`; `wifi-off` glyph; single polite alert labelled with the message, icon hidden; iOS announcement once per appearance; appears/disappears with Redux state.
    - `src/__tests__/offline-banner-flow-test.tsx` (6, real router): exactly one banner on `/`, `/favourites`, `/profile`, `/discovery/news-41423` while offline; on Profile it is hidden for unknown/online, shows when offline and hides again on reconnect without leaving the screen; none on Login.
    - Mutation check: rendering for `null` as well (`!isOnline`) fails 2 tests.
  - **Checks (actual):** `npm test -- --watchAll=false` → **959/959, 59 suites** (first full run; no timeouts). `npm run lint` → exit 0. `npx tsc --noEmit` → exit 0. `npx expo export --platform android` → exit 0 (scratch folder). `npx expo-doctor` → 20/20. During development one assertion was wrong (a Feather icon renders as glyph text, not a `name` prop) and was rewritten as in `icon-test.tsx`.
  - **No dependencies added.**
  - **Limitations:** the banner is only a connectivity indicator; Home's news/APOD error states still show offline until the cached feed (T32/T33). Safe-area spacing and real NetInfo timing can only be checked on a device.

## T32 — Feed cache persistence (write-on-success only)
- **Status:** COMPLETED (2026-12-14) — automated checks pass; manual verification NONE (nothing visible until T33)
- **Objective:** Save the last successful, valid news and APOD lists to AsyncStorage.
- **Prerequisites:** T21, T22, T27 (AsyncStorage wrapper)
- **Scope:** `features/offline/feed-cache.ts` (`saveFeedCache(source, items)`, `loadFeedCache(source)` with versioned key and shape validation); listener middleware on `matchFulfilled` of list endpoints → save only if `items.length > 0`; `feedCache` slice (`items`, `savedAt`). Tests: fulfilled valid → saved; rejected → not saved; empty → not saved; corrupt stored JSON → null.
- **Acceptance criteria:** Tests pass (meaningful offline test); standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** Not directly visible — verified in T33.
- **Expected outcome:** Offline requirements 2 and 8 met.
- **Outcome (T32):**
  - **`src/features/offline/feed-cache.ts` (new):**
    - Keys `orbitly.feedCache.v1.news` / `.apod` (the naming CLAUDE.md §3.9 already used).
    - Record `{ version: 1, source, savedAt, items }` with full `DiscoveryItem` snapshots.
    - `saveFeedCache(source, items, now?)` → `saved` / `rejected` (empty, non-array, any invalid item, wrong source or duplicate ID; storage untouched) / `error`.
    - `loadFeedCache(source)` → `found` / `missing` / `invalid` / `error`, through T27's `readJson`/`writeJson`.
    - Item validation reuses `parseStoredDiscoveryItem` from `favourites-storage.ts` (not duplicated; T27 code unchanged).
  - **`src/features/offline/feed-cache-slice.ts` (new):** `{ news, apod }` entries `{ items, savedAt } | null`; `feedCacheSaved` is ignored for invalid payloads (unknown source, bad timestamp, empty list, items of the other source) or anything older than the current entry. Selectors: `selectFeedCacheEntry`, `selectFeedCacheItems`, `selectFeedCacheSavedAt`. Registered as `feedCache` in `rootReducer`. No hydration and no consumer yet.
  - **`src/features/offline/feed-cache-persistence.ts` (new, on each store's listener middleware):**
    - Matches only `getNewsArticles.matchFulfilled` and `getRecentApod.matchFulfilled`. Rejected requests and detail endpoints are never matched.
    - Invalid or empty payloads are dropped before anything else.
    - Per source: results from requests that started before the newest accepted one (`meta.startedTimeStamp`) are ignored. Writes run in a serial queue, and superseded queued writes are skipped.
    - `feedCacheSaved` is dispatched only after `saveFeedCache` returned `saved`, so Redux mirrors storage. A failed write changes nothing, and the next success retries.
  - `src/store/index.ts` registers the reducer and the listener. `store-test.ts` asserts the new `feedCache` key and its initial state.
  - **Tests (71 new; 1030 total, 62 suites):**
    - `feed-cache-test.ts` (38): keys; save of news and APOD (full snapshots, version, source, `savedAt`, default time); replacement on success; unknown fields stripped; 9 rejected inputs (empty, non-list, null, raw DTOs, blank title, bad ID, non-HTTPS image, other source, duplicates) leave the stored cache untouched; unknown source; write failure → `error`, previous record kept; independent loads; timestamp round trip; missing; corrupt JSON; 14 invalid records (version, source, timestamps, list shape, empty list, invalid or mismatched items, bare array, string); read failure → `error`; a corrupt record of one source doesn't affect the other.
    - `feed-cache-slice-test.ts` (14): initial state; news/APOD independence both ways; newer replaces; older ignored; 6 invalid payloads ignored; selectors (stable empty array, real store).
    - `feed-cache-persistence-test.ts` (19, real store + real endpoints, mocked `fetch`):
      - saving: news saved and mirrored in Redux; APOD saved; normalised items stored, never DTOs;
      - failures: network error / HTTP 500 / unusable body neither write nor clear; APOD failure keeps the APOD cache; **success → failure → empty → success** keeps the first list until the last; empty APOD keeps the cache; invalid data written into the query cache is never saved, valid data is;
      - scope: detail endpoints never write; news/APOD independent;
      - ordering: **an older request finishing late can't overwrite a newer list**; an older valid list still saves when the newer request was empty; back-to-back successes end with the newest in storage and Redux;
      - storage: a failed write leaves Redux and storage unchanged; per-store isolation; a previous session's stored cache is replaced only by a new success.
    - Mutation checks: removing the stale-request check, and dispatching on a failed write, each fail a test.
  - **Checks (actual):** `npm test -- --watchAll=false` → **1030/1030, 62 suites** (first full run; no timeouts, no console output). `npm run lint` → exit 0. `npx tsc --noEmit` → exit 0. `npx expo export --platform android` → exit 0 (scratch folder). `npx expo-doctor` → 20/20.
  - **No dependencies added.** API endpoints, normalisers, Home, favourites and auth unchanged.
  - **Limitations:**
    - Requests that start in the same millisecond count as equally new, so the later-arriving one wins.
    - Invalid stored records are left in place until the next successful save overwrites them.
    - The cache is not loaded at launch or shown yet (T33).

## T33 — Show cached feed on Home when offline / on failure
- **Status:** COMPLETED (2026-12-15) — automated checks pass; manual offline cold-start check on a device REQUIRED
- **Objective:** Home falls back to the cached list when live data isn't available.
- **Prerequisites:** T31, T32, T25
- **Scope:** Hydrate `feedCache` at startup; `useDiscoveryFeed()` hook returns `{ items, origin: 'live' | 'cache', savedAt, isLoading, error, refetch }`; Home shows "Last updated <time>" when using cache; error state only when there is neither live nor cached data.
- **Acceptance criteria:** Offline cold start after a previous online session shows the cached list; standard checks pass; hook logic unit-tested.
- **Checks:** standard checks.
- **Manual verification:** Open app online → let feed load → close app → airplane mode → reopen → banner + cached cards + "Last updated".
- **Expected outcome:** Offline requirement 4 met.
- **Outcome (T33):**
  - **Startup hydration:**
    - New `src/features/offline/feed-cache-hydration.ts` (`startFeedCacheHydration`) is a one-shot listener on the new typed `storeInitialised` action. The action lives in `src/store/actions.ts`; `setupStore` dispatches it instead of the old plain `{ type: 'store/initialised' }`, which has the same type string.
    - The listener unsubscribes itself, then reads `news` and `apod` in parallel with `loadFeedCache`. `found` → entry; `missing`/`invalid` → loaded with no entry; `error` → `failed`. It is read-only, and nothing waits for it.
  - **Slice (`feed-cache-slice.ts`):**
    - New `hydration: { news, apod }` (`pending | loaded | failed`).
    - New `feedCacheHydrated` takes an entry only if it is valid and newer than the current one, so a late read never replaces a list saved this session, and `failed` never clears anything.
    - New `feedCacheCleared` resets the in-memory lists only. App code doesn't use it; it lets tests reset the shared store.
    - New selector `selectFeedCacheHydration`. T32 behaviour is unchanged.
  - **`useDiscoveryFeed(source)` (`src/features/discovery/hooks/use-discovery-feed.ts`, new):**
    - **Deviation:** it takes a `source` argument (the plan wrote `useDiscoveryFeed()`), so news and APOD stay independent sections with their own request, state and Retry.
    - It returns `{ items, origin, savedAt, isLoading, isEmpty, error, refetch }`. `isEmpty` was added so the existing empty states remain reachable.
    - It uses the existing list query (the other source's query is skipped, so there are no extra requests). The pure `selectDiscoveryFeed` picks, in order:
      1. a non-empty live list;
      2. else the saved list (while loading, after a failure or an empty response);
      3. else loading while hydration is pending;
      4. else empty / error / loading.
    - The query arguments `NEWS_FEED_LIMIT` and `APOD_HIGHLIGHT_DAYS` moved into the hook; the components re-export them.
  - **UI:**
    - `NewsFeed` and `ApodHighlight` use the hook. Their loading, error (Retry), empty and pull-to-refresh behaviour is unchanged when there is no saved list.
    - New `LastUpdatedNotice` (`features/offline/components/last-updated-notice.tsx`) shows "Saved news · Last updated 13 Dec 2026, 09:15" / "Saved picture · …" only while that section shows its saved list, with a `clock` icon and `textSecondary` caption. An unreadable time shows "…time unknown".
    - New `formatDateTime` in `utils/format-date.ts` (local date and 24-hour time, `null` for invalid input).
    - The news notice sits inside one always-present header `View`, so Home's header (and APOD's query) is never remounted.
    - Pull-to-refresh is also available while saved news is shown.
  - **HTTP cache finding:**
    - React Native's Android OkHttp keeps a 10 MB disk cache in `cacheDir/http-cache` (`OkHttpClientProvider.kt`, checked in `node_modules`).
    - Live headers (checked 2026-12-15): Spaceflight News `Cache-Control: max-age=600`, APOD `max-age=60`. For up to ~10 min, an offline news request can succeed from that cache and is then shown as live, with no label.
    - No HTTP caching was changed. Documented in CLAUDE.md §3.9 and README.
  - **Test infrastructure changes (assertions unchanged):**
    - `news-feed-test`, `apod-highlight-test` and `home-feed-flow-test` now `AsyncStorage.clear()` in `beforeEach`. Without it, a list saved by one test is (correctly) shown in place of the next test's error/empty state. The flow test also dispatches `feedCacheCleared()` on the shared store.
    - `favourite-button-test`, `favourites-list-test` and `favourites-persistence-test` stubbed "the next `getItem` call", which store creation now makes for the feed keys first. Three tests failed. The persistence-test stubs still passed, but may no longer have hit the favourites read they were written for.
      - All 8 stubs now target the favourites key via the new `interceptNextRead(key, read)` (`src/test-utils/async-storage.ts`).
    - `store-test`, `feed-cache-slice-test` and `feed-cache-persistence-test`: whole-state expectations now include `hydration`.
  - **Tests (69 new; 1099 total, 67 suites):**
    - `feed-cache-hydration-test.ts` (10, fresh stores):
      - both sources hydrate; independent (only news saved); missing; corrupt and wrong-version records (left in storage);
      - a read failure marks only that source `failed` while the other hydrates; a slow read doesn't delay the other source;
      - **a late read can't replace a newer saved list**;
      - read-only (no `setItem`/`removeItem`/`multiSet`); exactly one read per source per store even if `storeInitialised` is dispatched again;
      - session restore finishes while hydration is still pending.
    - `feed-cache-slice-test.ts` (+10): hydration reducer cases and the selector.
    - `use-discovery-feed-test.tsx` (23):
      - pure `selectDiscoveryFeed`: live preferred, kept through a failed refresh; saved list while loading, after a failure or an empty response; no premature error/empty while `pending`; error/empty without a saved list; Retry in flight → loading; exactly one display state in all 24 combinations;
      - hook on real stores: saved → live switch, failure and empty keep the saved list, error/empty without one, loading until a held read finishes, APOD's own list, news/APOD independence with Retry refetching only news, one shared request.
    - `home-cold-start-test.tsx` (4): **offline cold start from AsyncStorage alone** on a fresh store (both requests fail, both saved lists and labels shown, hydration writes nothing); error states without a saved list; a corrupt news record → error while APOD shows its saved list; loading (not error) while the reads are held.
    - `src/__tests__/home-cached-feed-flow-test.tsx` (8, real router; hydration results injected because the shared store hydrated at import):
      - both saved lists offline, with greeting → APOD → news order, labels and no raw ISO text;
      - live replaces saved (no labels); saved news + live APOD; live news + saved APOD; empty responses keep saved lists;
      - news error + Retry beside saved APOD (Retry requests only news);
      - pull-to-refresh on saved news requests only news and swaps in live data;
      - saved cards keep the favourite toggle and open `/discovery/news-41422`.
    - `last-updated-notice-test.tsx` (3) and `format-date-test.ts` (+11 for `formatDateTime`).
    - **Mutation checks**, each caught:
      - no "pending → loading" rule (4 failures);
      - a late hydration overwriting a newer list (2 failures);
      - "Last updated" also for live data (3 failures).
    - Two timing problems in the new hook test were fixed in the test, not hidden:
      - a fixed one-tick wait for hydration → `waitFor` on the hydration status;
      - assertions right after a stubbed response → `waitFor`.
      - Hooks are unmounted before `resetApiState` (a leaked RTK timer). The new files then passed 8 consecutive runs.
  - **Checks (actual):**
    - `npm test -- --watchAll=false` → **1099/1099, 67 suites**, twice, with no console output, teardown or open-handle warnings. The first full run had 3 favourites failures and a "worker failed to exit" warning, both fixed as described above.
    - `npm run lint` → exit 0 (2 unused-variable warnings fixed first). `npx tsc --noEmit` → exit 0. `npx expo export --platform android` → exit 0 (scratch folder). `npx expo-doctor` → 20/20.
  - **No dependencies added.** API endpoints, normalisers, HTTP caching, favourites persistence, auth and Details are unchanged.
  - **Limitations:**
    - Details doesn't yet use the saved lists (T34). Opening a saved card offline can still show Details' retryable error unless the item is in RTK Query's cache or favourites.
    - A failed refresh while a saved or live list is shown is silent (T36's notice).
    - Images that were never loaded online show the placeholder offline.
    - A cold start inside Expo Go needs Metro on the PC to load the JavaScript, which affects how the manual check can be done (see the task report).

## T34 — Offline details and favourites
- **Status:** COMPLETED (2026-12-15) — automated checks pass; manual offline check on a device REQUIRED
- **Objective:** Details and Favourites work fully offline.
- **Prerequisites:** T33, T29
- **Scope:** Extend the details resolver: RTK Query cache → feed cache → favourites → network; offline + not found → clear "Not available offline" state. Ensure expo-image uses disk caching for card/detail images; offline image fallback.
- **Acceptance criteria:** Offline: tap cached card → details render; favourites tab and favourite details render; standard checks pass; resolver unit-tested.
- **Checks:** standard checks.
- **Manual verification:** In airplane mode, open a cached item and a favourite → both show details (images if previously loaded).
- **Expected outcome:** Offline requirements 5 and 6 confirmed.
- **Outcome (T34):**
  - **Resolver (`use-discovery-item.ts`, extended in place; no second resolver):**
    - New `selectLocalDiscoveryMatch(state, parsed)` → `{ item, source }`, read-only. Order:
      1. `list-cache`: any cached news/APOD list query, as before;
      2. `item-cache`: the item's own cached single-item result;
      3. `feed-cache`: the hydrated feed cache of the item's source;
      4. `favourites`: only when `selectFavouritesHydrated`, i.e. the signed-in user's own loaded list.
      - `selectLocalDiscoveryItem` keeps its signature.
    - New `selectLocalLookupPending(state, source)`: that source's feed hydration is `pending`, or the signed-in user's favourites aren't loaded.
    - The ready state gains `source`. `origin` is unchanged: `'request'` for the item's own query result, `'cache'` for the other sources.
    - **Hook:**
      - A list, feed-cache or favourites hit skips the request.
      - An `item-cache` hit keeps its query subscribed (cached, no request), so RTK doesn't drop the entry after 60 s and reload the screen.
      - With `useIsOnline() === false` and no hit, no request is made: `loading` while a local source is pending, else the new `not-found` reason `'offline'`. When connectivity returns, the query un-skips and loads by itself.
      - `null` (unknown) and `true` behave as before (request).
      - The local match is selected with `shallowEqual`.
  - **`discovery-item-view.tsx`:** the `offline` reason shows **"Not available offline"** (`OFFLINE_NOT_FOUND_TITLE`), with a `wifi-off` icon, "This item isn't saved on this device. Connect to the internet to load it." and Go back. Other not-found reasons and errors are unchanged.
  - **Images (`discovery-image.tsx`):**
    - `cachePolicy={DISCOVERY_IMAGE_CACHE_POLICY}` = `'memory-disk'`, documented in the installed expo-image 58.0.19 types; the default was already `'disk'`.
    - This one shared component serves cards, the APOD highlight and Details. Placeholders, error fallback and video still frames are unchanged.
  - **Not changed:** API endpoints, normalisers, Details/Favourites screens, favourites persistence, feed-cache writes, Home.
  - **Tests (29 new; 1128 total, 69 suites):**
    - `use-discovery-item-offline-test.tsx` (25, real stores hydrating from AsyncStorage):
      - priority: list > item cache > feed cache > favourites, using the same ID with different titles;
      - exact-ID/source matching; favourites ignored when not the signed-in user's or not loaded;
      - read-only (no `setItem`/`removeItem`; slices unchanged);
      - offline, without requests: news and APOD from the feed cache; favourite-only news and APOD video;
      - offline: "offline" not-found at once; invalid ID stays `invalid-id`; item cache used; loading while the feed cache or favourites are still being read; user switch never shows the previous user's favourite (loading → offline not-found); reconnect → request → item;
      - online/unknown: `null` still requests (error, not "offline"); online fetch; 503 → retryable error; 404 → `missing`; local item used without a request; local item kept after a failed list refresh; APOD list cache.
    - `src/__tests__/offline-details-flow-test.tsx` (4, real router, offline):
      - Favourites tab → favourite-only APOD video → full Details (title, credit, Open on NASA, still frame with `memory-disk`, selected heart, banner) with no item request;
      - saved Home card → full Details with no request;
      - `/discovery/news-99999` → "Not available offline" + Go back, no request;
      - malformed link → "Content not found".
    - Existing tests:
      - `use-discovery-item-test` now clears AsyncStorage in `beforeEach`. Lists saved by earlier tests would otherwise resolve locally.
      - Its 4 exact `toEqual` expectations now include the new `source`.
      - Card, Details and APOD-highlight image tests also assert `cachePolicy`, and the Details image-failure test checks that the title and summary stay visible.
    - **Mutation checks:** no pending wait (3 failures), still requesting offline (5), feed cache ahead of RTK lists (5). Removing the favourites owner guard first survived, because the slice already clears the previous user's entries. A selector-level test was added, and it is caught now (1).
  - **Checks (actual):**
    - `npm test -- --watchAll=false` → **1128/1128, 69 suites**, twice, with no console output or teardown warnings. The first run of the new resolver tests printed React Redux "selector returned a different result" warnings: a real re-render defect, fixed with `shallowEqual`.
    - Once, a run of `src/features/discovery/components` right after editing three of its test files failed `apod-highlight-test` › "Retry refetches APOD…". It passed alone 3/3, and in 6 further folder runs and both full runs. It was most likely cold-transform load, but it is unexplained.
    - `npm run lint` → exit 0. `npx tsc --noEmit` → exit 0. `npx expo export --platform android` → exit 0 (scratch folder). `npx expo-doctor` → 20/20.
  - **No dependencies added.**
  - **Limitations:**
    - Images are only available offline if expo-image cached them while online; otherwise the placeholder shows. The disk cache can be evicted (size limit, or the system clearing app caches).
    - External links ("Read full article", "Open on NASA") still need a connection.
    - T35 (auto refresh) and T36 (refresh-failure notice) not started.

## T35 — Automatic refresh on reconnection
- **Status:** COMPLETED (2026-12-15) — automated checks pass; manual check on a device REQUIRED
- **Objective:** When connectivity returns, refetch discovery data automatically.
- **Prerequisites:** T30, T33
- **Scope:** Wire NetInfo into RTK Query `setupListeners(dispatch, customHandler)` with `refetchOnReconnect: true` (verify RTK docs), or a listener that refetches on offline→online transition — pick one, document it. Avoid duplicate refetch storms (debounce/only on real transition).
- **Acceptance criteria:** Offline→online triggers exactly one refresh per source; standard checks pass; transition logic tested.
- **Checks:** standard checks.
- **Manual verification:** Airplane mode on → off → banner disappears and feed refreshes ("Last updated" changes / newest article appears).
- **Expected outcome:** Offline requirement 7 met.
- **Outcome (T35):**
  - **Choice (decision D13): a dedicated listener**, not `setupListeners` + `refetchOnReconnect`.
    - Verified in the installed RTK 2.16.0: `onOnline` refetches every subscribed `refetchOnReconnect` query each time it is dispatched, with no notion of the previous state. It also covers only queries a screen is subscribed to.
    - Using it would still need our own transition detection, plus a second NetInfo path or handler. The listener reuses T30's single subscription and `connectivityChanged`.
  - **`src/features/offline/reconnect-refresh.ts` (new, `startReconnectRefresh`, registered in `setupStore`):**
    - Per store, it remembers the last known connectivity. `null` never overwrites it, and it is seeded from `getOriginalState()`, so preloaded state counts.
    - A reconnection is exactly `false → true`, including `false → null → true` (NetInfo's usual order: connected, then internet confirmed). Launch `null → true`, online at start, `true → true`, `true → null → true`, `→ false` and repeats never refresh.
    - Only while `signedIn`, it dispatches `getNewsArticles.initiate({ limit: NEWS_FEED_LIMIT }, { subscribe: false, forceRefetch: true })` and `getRecentApod.initiate({ days: APOD_HIGHLIGHT_DAYS }, …)`. These are independent, on the same cache entries Home reads, with no added subscription and no Details refetch.
    - RTK joins a request already in flight for the same entry (verified in `buildThunks.ts`), so a quick flap or a pull-to-refresh in progress never doubles a request.
  - **Unchanged:** API endpoints, normalisers, T30 listener and slice, T32 write-on-success (a successful refresh is saved through it), T33 Home selection (data and saved lists stay visible during the refresh), T34 resolver, favourites.
  - **Tests (19 new; 1147 total, 70 suites):**
    - `reconnect-refresh-test.ts` (17, real stores and endpoints, requests counted per source):
      - no refresh for launch `null → true`, an online preloaded store with repeats, `true → false`, staying offline, or unknown alone;
      - exactly one news and one APOD request for `false → true`, for a preloaded-offline store, and for `false → null → true`;
      - repeats add none; a flap while in flight is joined (1 each); a second real reconnection refreshes again (2 each); nothing while signed out; per-store tracking;
      - several subscribers still give one request per source;
      - the same cache entries Home reads are refreshed, with no subscription added;
      - a failing news refresh doesn't stop APOD, and vice versa (the successful one is saved);
      - the list stays shown (pending, data kept, Home's selection not loading) and the saved list unchanged until a response;
      - a failed refresh leaves the saved list in storage and memory.
    - `home-cached-feed-flow-test.tsx` (+2, real router):
      - offline with saved lists → `null`, `true`, `true`: the banner disappears, live news and APOD replace the saved lists, the labels go, and exactly 1 + 1 requests are made;
      - a refresh that fails again keeps the saved news, label and no error.
    - `use-discovery-item-offline-test.tsx`: the T34 reconnect test asserted that the item URL was the only request. Now it asserts the item once plus T35's one refresh per list (3 exact requests). This is intended behaviour, not a loosened assertion.
    - **Mutation checks**, each caught:
      - treating "not known online" like offline (4 failures);
      - letting `null` reset the remembered state (2);
      - dropping `forceRefetch` (4);
      - dropping the signed-in gate (1).
  - **Checks (actual):**
    - `npm test -- --watchAll=false` → **1147/1147, 70 suites**, twice in a row. The first full run had 1 failure, the T34 assertion above, which was updated as described.
    - The first run of the edited Home flow file alone failed 7 existing tests with `console.error` output. It then passed in 7 consecutive runs and in both full runs. Most likely Jest re-transforming the store's import chain cold, but that run's output wasn't captured.
    - `npm run lint` → exit 0. `npx tsc --noEmit` → exit 0. `npx expo export --platform android` → exit 0 (run after the listener was added; only a test changed afterwards). `npx expo-doctor` → 20/20.
  - **No dependencies added.**
  - **Limitations:**
    - A reconnection while signed out refreshes nothing; Home loads normally after sign-in.
    - If NetInfo goes straight from unknown to online without ever reporting offline (e.g. the app started in airplane mode and NetInfo's first report was `null`), there is no known offline state, so no automatic refresh. A pull-to-refresh or Retry still works.
    - T36 (refresh-failure notice) not started.

## T36 — Offline failure handling and verification
- **Status:** COMPLETED (2026-12-15) — automated checks pass; manual check on a device REQUIRED
- **Objective:** Prove a failed refresh never destroys cached content or favourites; polish failure messaging.
- **Prerequisites:** T34, T35
- **Scope:** Non-blocking error notice when a refresh fails while cached data is displayed; integration-style test: cache present → refetch rejected → cache + favourites unchanged; manual offline test checklist added to README.
- **Acceptance criteria:** Tests pass; manual checklist documented; standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** Follow README offline checklist (cold start offline, toggle while browsing, flaky network, restart).
- **Expected outcome:** Offline requirement 9 met; Phase 5 complete.
- **Outcome (T36):**
  - **Before T36:**
    - A failed request never touched the cache or favourites: T32 writes only on a valid, non-empty `matchFulfilled`, RTK keeps `data` through a failed refetch, and `feedCacheHydrated` and `feedCacheSaved` never clear anything.
    - The UI showed nothing about the failure. With saved content, the section showed the saved list plus "Last updated" and stayed silent. With live content, a failed pull-to-refresh was also silent.
    - Only "nothing to show" had an error state: news `ErrorState`, APOD compact error card. Empty responses fell back to the saved list.
  - **Notice:**
    - `selectRefreshFailed(view, live, isOnline)` (pure, in `use-discovery-feed.ts`) drives `useDiscoveryFeed().refreshFailed`. It needs cards shown, RTK's `isError` (false while pending), and `isOnline === true`.
    - So it is not shown offline (the banner applies), while connectivity is unknown (e.g. `false → null → true`), during a refresh, after a valid empty response, or when there is nothing to show (the existing error states remain).
    - It also covers a failed refresh of live content still on screen (e.g. pull-to-refresh). This is the same condition, not a new state.
    - `RefreshFailedNotice` (new, `features/offline/components/`): "Couldn't update the news" / "Couldn't update the picture of the day" + "You're still viewing saved content.", a warning icon, one polite `alert` view, and a ghost Retry button (that source's `refetch` only). It never shows API error text.
    - Placed in `NewsFeed`'s always-present header `View` and in `ApodHighlight` above the featured card. Each section reads its own source, so the two are independent.
  - **Unchanged:** feed-cache persistence, hydration, T35 listener, favourites, Details resolver, endpoints, normalisers, `selectDiscoveryFeed`. No new listener, retry policy or connectivity subscription.
  - **Tests (22 new; 1169 total, 72 suites):**
    - `src/__tests__/offline-refresh-failure-flow-test.tsx` (12, integration on the real routes, app store, T27, T32 and T35 listeners and AsyncStorage's mock; only `fetch` stubbed per source). Setup: saved news and APOD lists, two saved favourites (one favourite-only), an offline session, then a reconnection:
      - news 503 + APOD live:
        - saved news, its label and only the news notice; no error or loading state, no raw error text;
        - live APOD with no notice; one request per source;
        - news storage and in-memory entry unchanged, APOD saved by T32;
        - favourites equal, storage string equal, no favourites `setItem`;
        - a saved card opens Details;
      - after a failed refresh, the Favourites tab lists both and the favourite-only item opens with no request;
      - APOD fails + news live (mirror);
      - both 503: both notices, snapshot of storage, entries and favourites unchanged;
      - invalid 200 bodies: same as failure, nothing overwritten;
      - empty bodies: no notice, no empty state, nothing overwritten;
      - Retry on the news notice: 1 news request, notice gone, new list saved, APOD notice and storage kept;
      - pull-to-refresh success clears the notice;
      - no notice offline or while unknown; no notice or loading state during a held refresh, then live data;
      - nothing saved + news 503: full error state, no notice;
      - live content + failed pull-to-refresh: cards kept, news notice only.
    - `use-discovery-feed-test.tsx` (+8, `selectRefreshFailed` truth table). `refresh-failed-notice-test.tsx` (2: text, alert and live region, Retry with hint).
    - **Mutation checks**, each caught:
      - unknown treated as online (2 failures);
      - no "cards shown" check (1 unit, then 1 integration after a Home-level test was added);
      - no `isError` check (10).
  - **README:**
    - "Offline verification checklist" (A cold start, B Details and Favourites, C reconnection, D failed refresh, E restart).
    - D explains that airplane mode can't produce the notice. It describes blocking one API host on the network (with the HTTP-cache and DNS caveats) or running the integration suite.
    - Also: a features row, item 7 and the notice conditions in the Offline-first section, and the new suites in Testing.
  - **Checks (actual):**
    - `npm test -- --watchAll=false` → **1169/1169, 72 suites**, twice, with no failures and no console output in the new suite.
    - `npm run lint` → exit 0. `npx tsc --noEmit` → exit 0. `npx expo export --platform android` → exit 0 (scratch folder). `npx expo-doctor` → 20/20.
  - **No dependencies added.**
  - **Limitations:**
    - While NetInfo reports unknown (`null`), no notice is shown, even for a real failure; the cards stay and pull-to-refresh still works.
    - A real failure can only be produced on a device by blocking an API host on the network. Android's HTTP cache (news 10 min, APOD 1 min) can answer instead within its lifetime.

---

# Phase 6 — Testing & quality

## T37 — Test suite review and gap filling
- **Status:** COMPLETED (2026-12-15)
- **Objective:** Ensure ≥3 meaningful tests (expected: validation, normalisers, favourites, feed cache, offline banner, components) and fill gaps.
- **Prerequisites:** T36
- **Scope:** Review coverage of critical logic; add missing tests; `npm test -- --coverage` summary in report.
- **Acceptance criteria:** All tests pass; README testing section lists suites.
- **Checks:** standard checks + coverage.
- **Manual verification:** Run `npm test`.
- **Expected outcome:** Testing requirement clearly satisfied.
- **Outcome:**
  - **Audit.** All six areas were reviewed against the production code and coverage, which was also measured over every `src/` file, including files no test imports.
    - Validation, normalisers, favourites, feed cache, the offline banner and the shared components were already covered by meaningful behaviour tests: boundaries, malformed input, races, per-source independence and accessibility.
    - Genuine gaps were found in four places (below).
    - Validation and normalisers needed no new tests: `validation.ts` and `normalizers.ts` are already at 100% branches, with boundary and junk-input tests.
  - **Tests added (15 new test cases, 1169 → 1184, in 4 files):**
    - `offline-banner-test.tsx`:
      - on Android, the banner relies on its live region and makes no imperative announcement (this guards against double speech);
      - on iOS, it announces again when it reappears after a reconnection.
      - The `Platform.OS === 'ios'` else-branch was previously never run.
    - `refresh-failed-notice-test.tsx`:
      - Retry stays outside the `accessible` alert group (nested, it would be unreachable by screen readers);
      - the icon is the `warning`-coloured `alert-circle`, and decorative.
    - `favourites-slice-test.ts`:
      - `parseStoredDiscoveryItem` (shared by favourites **and** the feed cache) rejects a non-object item and wrongly typed `summary`, `sourceName`, `credit`, `publishedAt`, `externalUrl` or a missing `id`;
      - an empty stored credit is dropped;
      - items saved at the same instant have a stable ID order (the selector's tie-break was untested).
    - `feed-cache-persistence-test.ts`: lists that arrive while a write hangs collapse. Exactly two writes happen (the hung one, then the newest), the middle list is skipped, and storage and Redux end with the newest. The superseded-write branch was previously never run.
  - **Config:**
    - `package.json` → `jest.collectCoverageFrom` (all of `src/` minus tests, fixtures, `test-utils`, `.d.ts`), so coverage reports production code only and shows unimported files. No threshold.
    - `.gitignore` → `/coverage` (it appeared as untracked after the first coverage run).
  - **Docs:**
    - README "Testing" was rewritten: tools, commands (all, coverage, one file, a folder, by name, watch), the cold-cache note, T37 results, and **all 72 suites grouped by area** (verified by script against the file list). The "What still needs a device" note covers what Jest can't reproduce, and states that no Maestro tests exist yet.
    - The obsolete "Planned suites" list was removed, along with the incorrect claim that only `*-test` files are collected.
    - CLAUDE.md §3.11: coverage conventions, the README suite list, the `jest.replaceProperty(Platform, 'OS', …)` pattern, and the cold-cache note extended to coverage and Jest-config changes.
  - **Checks (actual):**
    - `npm test -- --watchAll=false` → **72/72 suites, 1184/1184 tests**.
    - `npm test -- --coverage` (warm) → 72/72, 1184/1184. Coverage: **98.52% statements, 97.02% branches, 97.83% functions, 98.70% lines**.
    - `npm run lint` → exit 0. `npx tsc --noEmit` → exit 0. `npx expo export --platform android` → exit 0 (to a scratch folder). `npx expo-doctor` → 20/20.
  - **No production code changed. No dependencies added.**
  - **Remaining issues:**
    - **Cold runs time out.** The first `--coverage` run, and the first run after editing the Jest config, timed out in heavy router suites while Jest re-transformed the files: 19 and 1 failures, all 15 s timeouts or follow-on failures. Warm re-runs passed. This is the known cold-cache behaviour, not a test defect.
    - **Intermittent worker-exit warning.** "A worker process has failed to exit gracefully" was printed after some parallel runs (all tests passing), including before any T37 test change.
      - `npx jest --detectOpenHandles` (in-band) reports no open handles, so the leaking suite wasn't identified.
      - Recommended follow-up (T40): bisect with `--runInBand` per folder or `--logHeapUsage`.
    - **Uncovered lines are defensive or unreachable:**
      - the `never` fallback in `app-error.ts`;
      - the loading guard in `register-form.tsx` behind a disabled button;
      - Details' `router.replace('/')` (the stack anchor makes `canGoBack()` true);
      - the owner-mismatch guard in `favourites-persistence.ts`;
      - the unused `use-color-scheme` hooks.

## T38 — Maestro E2E flow (optional)
- **Status:** IMPLEMENTED — awaiting the user's Maestro run (2026-12-15)
- **Objective:** One Maestro flow: login → Home → open details → favourite → Favourites tab.
- **Prerequisites:** T37
- **Scope:** `.maestro/login-and-favourite.yaml`; README instructions. Requires Maestro installed locally and an emulator — user runs it.
- **Acceptance criteria:** Flow file valid; user confirms run result.
- **Checks:** Claude can't run Maestro without an emulator — state this explicitly.
- **Manual verification:** `maestro test .maestro/login-and-favourite.yaml`.
- **Expected outcome:** Optional E2E evidence.
- **Outcome:**
  - **Flow** (`.maestro/login-and-favourite.yaml`, 35 commands):
    1. `stopApp`, then `openLink` into **Expo Go** (`appId: host.exp.exponent`). The URL is overridable with `-e EXPO_URL`.
    2. If a restored session lands on Home, log out via Profile.
    3. Sign in with the demo account (overridable with `-e USERNAME/PASSWORD`).
    4. Wait for the tabs, then scroll to the first Home news card and copy its title.
    5. Open the card and assert that Details shows the same title.
    6. Favourite the item. If it was saved by an earlier run, unfavourite it first, so the add is always performed. The heart's label changes from `Add …` to `Remove …`.
    7. Go back, open the Favourites tab, and assert that the newest favourite's title equals the opened one and that its heart shows the saved state.
    - Titles are compared with `assertTrue` (JavaScript), never as regex `text:` selectors.
    - The syntax was checked against the current docs.maestro.dev pages (`openLink` for Expo Go, `extendedWaitUntil`, `scrollUntilVisible`, `copyTextFrom`, `evalScript`, `assertTrue`, `runFlow when`, `stopApp`, `back`). The YAML parses (js-yaml: 2 documents, 35 commands).
  - **Selectors added (test IDs only, no behaviour change):**
    - `login-username` / `login-password` on the Login fields;
    - `tabBarButtonTestID` `tab-home` / `tab-favourites` / `tab-profile`;
    - `discovery-details-title`;
    - `<card testID>-title` on `DiscoveryCard` titles (`discovery-card-title` on Home, `favourites-list-card-<id>-title` on Favourites).
  - **Docs:**
    - README: a new "End-to-end flow (Maestro, optional)" section (what it verifies, repeatability, prerequisites including the native Windows install and Java 17+, run commands and overrides, the success criteria, and environment failures).
    - CLAUDE.md §3.11: the selectors the flow depends on, and the Expo Go approach.
  - **Checks (actual):**
    - `npm test -- --watchAll=false` → 72/72 suites, 1184/1184 tests.
    - `npm run lint` → exit 0. `npx tsc --noEmit` → exit 0. `npx expo export --platform android` → exit 0 (to a scratch folder). `npx expo-doctor` → 20/20.
  - **Maestro was NOT executed.** Neither Maestro nor `adb` or an emulator is available in Claude's environment.
  - **Outstanding (user):**
    - Run the flow and report the result. T38 is complete only after the user confirms a passing run.
    - Points the docs don't state explicitly, to confirm on that first run:
      - multi-key selectors (`id` + `text` / `enabled`) inside `runFlow when.visible`;
      - `index` on `copyTextFrom`;
      - `copyTextFrom` reading a card title nested in an `accessible` Pressable on Android;
      - `exp://127.0.0.1:8081` reaching Metro via `adb reverse`.
  - **No dependencies added.**

## T39 — Accessibility, touch-target and responsiveness audit
- **Status:** COMPLETED (2026-12-15) — audited by source inspection and automated tests; no emulator or device (the user can't run emulators), see "Not verified on a device"
- **Objective:** Verify ≥44pt/48dp targets, labels, contrast, small phones and tablets.
- **Prerequisites:** T36
- **Scope:** Audit all pressables; fix issues; check layouts at small width and tablet width (`MaxContentWidth`, grid columns on wide screens if cheap).
- **Acceptance criteria:** Audit table in report; fixes applied; standard checks pass.
- **Checks:** standard checks.
- **Manual verification:** Try a small emulator and a tablet emulator; enable TalkBack/VoiceOver briefly on Login and Home.
- **Expected outcome:** Styling requirements satisfied.
- **Outcome:**
  - **Audit scope.**
    - Screens: Login, Register, Home (greeting, APOD, news cards), Details, Favourites, Profile, the session-restore error, the offline banner, and the refresh-failed / last-updated notices.
    - Components: `Button`, `IconButton`, `TextField`, `Card`, state views, `DiscoveryCard`, `FavouriteButton`, `DiscoveryImage`, form banners, the tab bar and the Details header.
    - Method: every `Pressable`/`onPress`, every fixed size, `numberOfLines` and `hitSlop`, every horizontal row, and the palette contrast were checked in the source.
  - **Touch targets: no defects.**
    - `Button`, `IconButton` (favourite heart, password toggle) and `TextField` enforce `minHeight`/`minWidth` = `TouchTarget` (48), covered by existing tests.
    - Cards, the APOD card and the compact notices have `minHeight` 48. Tab items have `minHeight` 48 (about ⅓ of the screen width).
    - The card heart is a sibling of the card button (no nested or overlapping pressables). No `hitSlop` is needed anywhere.
  - **Accessibility: one defect fixed.**
    - **Fixed:** form field errors weren't announced on iOS. `TextField` only had `accessibilityLiveRegion`, which is Android-only, so a VoiceOver user who submitted an invalid form heard nothing. It now calls `announceForAccessibilityWithOptions('<label>: <error>', { queue: true })` on iOS, once per new message; queued, so several errors are all read. Android is unchanged (no double speech).
    - **No change needed:**
      - roles, names and states: cards (label with source, title and "In favourites"), toggles (`selected`), disabled/busy;
      - decorative icons and pictures hidden; headers on section titles and the Details title;
      - loading as a busy `progressbar`; errors, the offline banner and refresh failures as polite alerts;
      - the iOS banner announcement (T37 tests); the profile avatar as a labelled image;
      - the tab bar (expo-router tabs provide the `tab` role and selected state); the Details back button (platform label).
    - **Contrast:** verified by computation. Every text colour on every surface is ≥ 4.5:1 in both palettes; the lowest is 4.57 in dark. It is now guarded by a test.
  - **Responsiveness: one defect fixed.**
    - **Fixed:** `Button` labels were limited to one line, so at large system font sizes on narrow phones longer labels (e.g. "Explore discoveries" inside the empty state's padding, about 240 dp of width at 320 dp) would be truncated. Labels now wrap. The button grows taller, and the loading spinner still overlays the label.
    - **No change needed:**
      - no fixed widths: images use `width: '100%'` plus `aspectRatio`, and the avatar is 96 dp;
      - every text-bearing row lets the text shrink (`flex: 1` / `flexShrink: 1`);
      - long titles wrap on Details (no limit), and cards cap them at 3 lines with the full text in their accessibility label;
      - `Screen` caps content at `MaxContentWidth` (800) and centres it, which also applies to the `FlatList` screens.
    - Grid columns on tablets were not added. A single column of cards at most 800 dp wide is readable, and a grid would change Home's single-`FlatList` structure (T25). It is optional per the plan.
  - **Tests (+54; 73 suites, 1238 tests):**
    - `text-field-test.tsx`:
      - on iOS, a new error is announced once with the field name and queued, not re-announced while unchanged, and announced again when it changes;
      - on Android, only the live region is used.
    - `button-test.tsx`: a long label has no `numberOfLines` or `ellipsizeMode`.
    - `src/constants/__tests__/theme-contrast-test.ts` (new): a reference check of the WCAG formula, plus every text colour × surface × palette and `onPrimary` on `primary`.
  - **Test gotcha found:** `jest.spyOn(AccessibilityInfo, …)` returns React Native's existing Jest mock, with calls left over from earlier tests, so the spy needs `mockClear()` (recorded in CLAUDE.md §3.11).
  - **Docs:**
    - README: a new "Accessibility and responsiveness" section, plus the Testing suite list.
    - CLAUDE.md: the `TextField` iOS announcement, the rule that `Button` labels never truncate, the contrast test, and the `AccessibilityInfo` spy note.
  - **Checks (actual):**
    - `npm test -- --watchAll=false` → 73/73 suites, 1238/1238 tests.
    - `npm run lint` → exit 0. `npx tsc --noEmit` → exit 0. `npx expo export --platform android` → exit 0 (to a scratch folder). `npx expo-doctor` → 20/20. `git diff --check` → clean.
  - **Not verified on a device** (no emulator by the user's decision; Jest can't render real layouts or speech):
    - actual rendering at about 320 dp width and on a tablet;
    - TalkBack and VoiceOver order and speech;
    - the iOS queued announcement as actually spoken;
    - the tab bar at the largest font sizes (React Navigation's own layout).
  - **Follow-ups (not done, larger than T39):**
    - **APOD alt text.** The APOD API provides `alt` text, but `DiscoveryItem` drops it, so pictures are decorative. Adding it means a model and normaliser change plus a cache/favourites format consideration.
    - **Pull-to-refresh** has no screen-reader alternative while content is shown. Reconnection refresh and Retry cover failures; an accessibility "Refresh" action on the lists could be added.
    - Optional tablet grid columns.
  - **No dependencies added.**

## T40 — Full QA pass and bug fixing
- **Status:** COMPLETED (2026-12-15) — automated QA done and all checks clean; the user's on-device checklist run (Expo Go, no emulator) is still REQUIRED
- **Update (recorded in T44, 2026-12-15):** the user reported, in the T41 task prompt, that the physical-phone manual QA behaved as expected. Per-item pass/fail results were not recorded.
- **Objective:** End-to-end check against the requirement checklist in `CLAUDE.md` §2; fix bugs.
- **Prerequisites:** T37, T39
- **Scope:** Standard checks, `npx expo-doctor`, `npx expo install --check`; walk the checklist; fix defects (split into follow-up tasks if large).
- **Acceptance criteria:** All checks clean; checklist all ticked or issues logged.
- **Checks:** standard checks, expo-doctor.
- **Manual verification:** User runs through the full checklist on a device.
- **Expected outcome:** Submission-ready app.
- **Outcome:**
  - **Requirement audit.** Every item of CLAUDE.md §2 was checked against the code, tests and docs (table in the T40 report).
    - **Met:** all mandatory app requirements (auth, navigation, Home, Details, state, favourites, styling, quality, offline-first 1–9).
    - **Not done yet, planned:** README screenshots (T43) and the demo video (T44).
    - **Optional, not done:** the bonus (T42).
    - **Needs a device:** on-device behaviour.
    - **Verified:** the GitHub repo `hansanaUOM/ORBITLY` is public (GitHub API 200). `AI_USAGE.md` contains two real human corrections (T12, T14a).
  - **Defects fixed:**
    1. **The README was out of date and partly false.**
       - The status line said "Early development … features have not been built yet".
       - Features rows said "not yet used by a screen" or "no UI yet", or that loading/error states existed only on Home.
       - Tech stack said "discovery endpoints planned". There was a duplicate "Planned" folder tree, and the current tree had no `features/offline/`.
       - "Planned: name on Home (T25)" was still listed.
       - It claimed RTK Query refetches on reconnect, which contradicts D13.
       - The T39 text wrongly said the card's screen-reader label includes the summary.
       - Root cause: earlier tasks updated their own sections but not the summary sections. All corrected.
    2. **Jest oversubscription** (the intermittent worker-exit warning and cold-run timeouts).
       - Diagnosis:
         - the in-band run exits cleanly with no open handles;
         - the JS heap is 120–300 MB per worker (median 207 MB);
         - the default 11 workers on a 7.7 GB machine gave 61 s runs with a warning in 1 of 3 runs; 2 workers gave 0 of 3 and were no slower.
       - Fix: `jest.maxWorkers: "50%"`.
       - Validation:
         - a cold `--coverage` run after `--clearCache` passed with 0 timeouts (T37 had 19);
         - warm runs take 17–19 s with no warning;
         - one warning remained on a cold run (teardown timing under load; no handles open).
       - No timeouts were raised and nothing was suppressed.
  - **Reviewed, no change:**
    - The unused template packages `expo-device`, `expo-symbols`, `expo-glass-effect` and `@expo/ui` are kept, with evidence in CLAUDE.md §3.12:
      - `expo-glass-effect` is an `expo-router` dependency;
      - `@expo/ui` and `expo-symbols` are optional peers of `expo-router`;
      - `expo-device` is unreferenced;
      - none has a plugin;
      - removing them gains nothing and churns the lockfile.
    - Security sweeps found nothing:
      - no `console` calls in app code;
      - no `http://` URLs;
      - only the storage wrappers import AsyncStorage or SecureStore;
      - tokens appear only in the auth feature;
      - no TODOs.
  - **Docs:**
    - README: the corrections above, a new "Manual QA checklist (physical phone)" section (20 checks plus offline sections A–E), Contents, and the Jest note.
    - CLAUDE.md:
      - §10 statuses: D2/D3/D4/D9 → Applied; D6 → Applied, with "explicit user approval not recorded";
      - §3.12 dependency decision;
      - §3.11 worker count.
    - AI_USAGE.md: log entries for T37–T40.
  - **Checks (actual):**
    - `npm test -- --watchAll=false` → **73/73 suites, 1238/1238 tests** (16.6 s).
    - `npm run lint` → exit 0, no problems. `npx tsc --noEmit` → exit 0.
    - `npx expo export --platform android` → exit 0 (to a scratch folder). `npx expo-doctor` → 20/20.
    - `npx expo install --check` → "Dependencies are up to date". `git diff --check` → clean.
  - **Remaining:**
    - The user's run of the README manual QA checklist on a phone (Expo Go).
    - T38's Maestro flow is still unexecuted.
    - Screenshots (T43), demo video (T44), optional bonus (T42).
    - Follow-ups from T39: APOD alt text; a screen-reader alternative to pull-to-refresh; optional tablet grid.
    - External services (DummyJSON, Spaceflight News, NASA) must be reachable for live data; DummyJSON registration is simulated by design (D5).
  - **No dependencies added or removed.**

---

# Phase 7 — Finalisation

## T41 — UI polish and branding
- **Status:** COMPLETED (2026-12-15). Assets and config were validated programmatically. The installed-app icon and native splash have **not** been seen on a device; that check is deferred to T45.
- **Objective:** App icon, splash, consistent spacing, subtle visual polish.
- **Prerequisites:** T40
- **Scope:** Orbitly icon/splash assets (user-provided or generated simple asset), `app.json` updates, minor visual tweaks. No new features.
- **Acceptance criteria:** Icon/splash show Orbitly branding; standard checks pass.
- **Manual verification:** Launch app → branded splash and icon.
- **Expected outcome:** Professional look.
- **Outcome:**
  - **Identity.** The emblem is a violet planet (`primary`) inside a tilted cyan orbit (`accent`), with a small white moon on the front of the orbit, on deep space (`#0B0D17`).
    - The orbit passes behind the planet at the top and in front of it at the bottom. Dark gaps separate the front parts, so the depth still reads at launcher size.
    - The splash adds a monoline "Orbitly" wordmark (`text`), with the dot of the "i" in cyan.
    - All colours are existing theme tokens.
  - **Generator.** `scripts/generate-brand-assets.js` is the only way the assets are made: `node scripts/generate-brand-assets.js`, about 20 s.
    - It needs no dependencies. It draws shapes with distance functions, anti-aliases with 4×4 supersampling (8×8 for the favicon) and writes PNGs with Node's `zlib`.
    - It also prints safe-zone measurements.
  - **Assets** (all in `assets/images/`, same filenames, RGBA PNG):
    - `icon.png` 1024² is opaque (alpha 255 everywhere) and full-bleed, as iOS requires.
    - `android-icon-foreground.png` 1024² has a transparent background. The emblem extent is 303.5 px, inside the 66/108 dp safe circle (312.9 px).
    - `android-icon-background.png` 1024² is an opaque gradient with three faint stars.
    - `android-icon-monochrome.png` 1024² is a white silhouette with transparent gaps.
    - `splash-icon.png` 1024² is transparent and contains the emblem and wordmark.
    - `favicon.png` 48² is the icon rendered at that size.
    - **New:** `brand-mark.png` 288² is the emblem alone, for Login.
    - **Removed:** `assets/expo.icon/` (Expo's Icon Composer bundle with the Expo logo).
  - **`app.json`:** two changes; the name, slug, scheme, plugins and Android settings are unchanged.
    - The `ios.icon` → `./assets/expo.icon` entry was removed. iOS now uses the top-level `icon` (documented fallback: "If specified, this overrides the top-level `icon` key").
    - The splash `imageWidth` went from 76 to 224.
  - **Splash sizing** (checked in the installed `expo-splash-screen` plugin source, `withAndroidSplashImages.js`):
    - Android draws the image `imageWidth` dp square, centred in a 288 dp canvas, as the Android 12+ splash icon. Only the central 192 dp circle (radius 96 dp) is visible.
    - The furthest wordmark bounding-box corner is 418.7 px from the centre of the 1024 px image, i.e. 91.6 dp at 224 dp. The artwork therefore stays inside the visible circle.
    - iOS shows the same image at 224 pt.
    - The tagline was left out of the native splash: at this size it would be about 6 dp tall and unreadable. It stays on the Login screen.
  - **UI polish:**
    - The spacing audit found every margin, padding and gap already uses `Spacing` tokens, and there are no raw colours in components. Nothing changed there.
    - One inconsistency was fixed: Login's brand block showed a generic Feather `star`. It now shows the Orbitly emblem (`brand-mark.png`, expo-image, 96 dp). The image is decorative (`accessible={false}`) because the visible "Orbitly" heading follows it. Test ID `login-brand-mark`.
  - **Jest:** added `"^@/assets/(.*)$": "<rootDir>/assets/$1"` to `jest.moduleNameMapper`, mirroring tsconfig's `@/assets/*`. jest-expo's generic `@/*` → `src/*` mapping otherwise resolved `@/assets/...` into `src/` and failed 26 tests in 9 router suites that render Login.
  - **Checks (actual results):**
    - `npm test -- --watchAll=false`: 73/73 suites and 1238/1238 tests pass (cold run 59 s, warm 48 s).
    - `npm run lint`: 0 problems. `npx tsc --noEmit`: exit 0.
    - `npx expo export --platform android` (output to a temp dir): exit 0, one 3.5 MB Hermes bundle. `brand-mark.png` is in the exported assets (MD5 match).
    - `npx expo-doctor`: 20/20. `npx expo install --check`: up to date. `git diff --check`: clean.
    - `npx expo config --type public` shows the expected icon, adaptive-icon and splash paths.
    - Every referenced asset was decoded with `jimp-compact` (from `@expo/image-utils`) to confirm its dimensions and alpha range.
  - **Remaining (T45):** check the launcher icon (adaptive mask, themed icon) and the native splash on the installed release APK. Expo Go shows its own icon and doesn't show the configured splash.

## T42 — Bonus feature
- **Status:** COMPLETED (2026-12-15). Option (a), chosen by the user. Automated checks pass. The animations have **not** been seen on a phone; checking them in Expo Go is OPTIONAL (README Manual QA row 21).
- **Objective:** Implement exactly one bonus option, only after all mandatory work is complete.
- **Prerequisites:** T40
- **Options:** (a) Smooth Reanimated interaction — e.g. animated favourite heart + card press scale (Reanimated 4 already installed; **recommended**, low risk); (b) dark-mode toggle persisted in AsyncStorage (light palette already exists from T04); (c) additional RNTL component tests.
- **Acceptance criteria:** Chosen feature works, documented in README; standard checks pass.
- **Manual verification:** Depends on choice.
- **Expected outcome:** Up to +5 marks.
- **Outcome:**
  - **Versions:** `react-native-reanimated` 4.7.1 and `react-native-worklets` 0.13.0, both already installed. No dependency was added. `babel-preset-expo` applies the worklets plugin automatically; the exported Hermes bundle contains worklet hashes. Before T42, no app code imported Reanimated.
  - **`Motion` tokens** in `src/constants/theme.ts`: `pressScale 0.97`, `pressInMs 90`, `pressOutMs 140`, `favouriteAddScale 1.25`, `favouriteRemoveScale 0.85`, `favouriteOutMs 110`, `favouriteBackMs 170`.
  - **Favourite heart (`favourite-button.tsx`):**
    - An `Animated.View` wrapper (test ID `<testID>-animated`) holds the layout `style` and the scale. The `IconButton` inside keeps its label, state, 48 dp size, backdrop and test ID.
    - `onPress` dispatches `toggleFavourite` **first**. It then sets `withSequence(withTiming(1.25 or 0.85), withTiming(1))` (adding or removing).
    - Each press replaces the running animation, and every sequence ends at 1, so rapid taps can't leave it stuck.
    - It animates only on the user's press, never on store changes (such as hydration after sign-in), so lists don't flash.
    - Redux remains the only source of the favourite state.
  - **Card (`discovery-card.tsx`):**
    - The outer `View` is now an `Animated.View` (test ID `<testID>-container`), so the card and its heart scale together.
    - It uses the card `Pressable`'s own `onPressIn` (`withTiming(0.97)`) and `onPressOut` (`withTiming(1)`). There are no new pressables or nesting, and the existing `Opacity.pressed` dimming stays.
    - Press-out also fires for cancelled presses, so the card always returns to scale 1.
  - **Reduced motion:**
    - `useReducedMotion()` (Reanimated 4) reads the system setting when the app starts; it doesn't re-render when the setting changes. When it is on, the heart's scale is set to 1 and the card doesn't scale.
    - Reanimated's default `ReduceMotion.System` would also jump `withTiming` to its end value, but the explicit check skips the animation entirely and makes the behaviour testable.
    - The meaning never depends on motion: the filled circle, labels and `selected` state come from Redux.
  - **React Compiler:** shared values are written with `.set()` and read with `.get()`. The `react-hooks/immutability` rule (React Compiler is enabled) rejects `.value =` on hook results, and Reanimated 4 provides `get`/`set` for this case.
  - **Jest setup for Reanimated:**
    - **Problem:** importing `react-native-reanimated` under Jest failed (`Cannot read properties of undefined (reading 'loadUnpackersWithCode')`). The card and heart are rendered by most router suites.
    - **Fix, as in Reanimated's testing guide:**
      - `test/jest-resolver.js` chains Reanimated's resolver in front of the preset's `@react-native/jest-preset` resolver, so existing resolution is unchanged.
      - `test/jest-setup-after-env.ts` calls `setUpTests()`.
      - `package.json` gets the matching `jest.resolver` and `jest.setupFilesAfterEnv` entries.
    - **Typing:** `src/test-utils/animated-style.ts` (`animatedScale(element)`) reads the real animated scale. Reanimated's published TS types resolve to the web stub `getAnimatedStyle(): void`, so the helper restores the native Jest signature in one place.
  - **Tests (11 new):**
    - `favourite-button-animation-test.tsx` (5): initial scale 1; add pops (>1, ≤1.25) then 1, with state, label and selected immediate; remove dips (<1, ≥0.85) then 1; 5 rapid taps end at 1 in the correct state; reduce motion keeps the scale at 1 throughout.
    - `discovery-card-press-test.tsx` (6): press-in → 0.97, press-out → 1; a cancelled press → 1 with no navigation; a full press calls `onPress` once and ends at 1; label, hint, role, 48 dp and two separate buttons are kept while pressed; the heart toggles without opening Details or scaling the card; reduce motion → no scale and `onPress` still fires.
  - **Mutation check:** five deliberate breakages were each caught by the new tests:
    - no press-in scale (1 test failed);
    - no press-out restore (2);
    - heart not settling at 1 (3);
    - ignoring reduced motion (1);
    - same pop for removal (1).
    - The originals were restored.
  - **Checks (actual):**
    - `npm test -- --watchAll=false`: 75/75 suites and 1249/1249 tests pass (84–101 s).
    - `npm run lint`: 0 problems. `npx tsc --noEmit`: exit 0.
    - `npx expo export --platform android` (to a temp dir): exit 0. The Hermes bundle is 4.4 MB, up from 3.5 MB in T41 because Reanimated is now imported.
    - `npx expo-doctor`: 20/20. `npx expo install --check`: up to date. `git diff --check`: clean.
  - **Jest warning:**
    - Parallel runs printed "A worker process has failed to exit gracefully".
    - A full in-band run with `--detectOpenHandles` reported no open handles.
    - A baseline run with **all T42 changes temporarily reverted** printed the same warning, so it isn't caused by T42.
    - The machine was under heavy load during this task: run times varied from 66 to 421 s. Two cold-cache runs, one with and one without T42, had 25 load timeouts each; both passed on re-run.
  - **Not verified:** how the animations look and feel on a phone (Jest only checks timing and end states), and reduced motion on a real device.

## T43 — README finalisation and screenshots
- **Status:** COMPLETED (2026-12-16). The README was completed on 2026-12-15. All six screenshots were captured by the user on their physical Android phone, inspected, and added to the README on 2026-12-16. Three differ slightly from the requested state (see the 2026-12-16 update); optional recaptures are listed.
- **Objective:** Final README: screenshots, accurate feature list, architecture, state-management reasoning, Key decisions.
- **Prerequisites:** T41 (T42 if done)
- **Scope:** User captures screenshots into `docs/screenshots/`; Claude updates README text and links.
- **Acceptance criteria:** No "planned" items remain that are actually implemented (and vice versa).
- **Expected outcome:** Submission-quality README.
- **Outcome:**
  - **README restructured, not replaced.** Most existing content is kept; the order is now:
    1. intro (problem, value, offline-first, highlights, status, no backend);
    2. Screenshots (pending table);
    3. Features, grouped by area;
    4. Tech stack (packages the app actually uses, each with its purpose);
    5. External APIs;
    6. Architecture (layers, accurate folder tree, navigation, API and normalisation, authentication);
    7. a new **State management** section with a data-ownership table and the reasoning;
    8. a new **Offline-first design** section (a Mermaid data-flow diagram, 8 behaviour rules, images-offline limits, storage overview, verification checklist A–E);
    9. Design system, accessibility and motion;
    10. Getting started (real clone URL);
    11. **Testing and quality** (a quality-checks table, then the suites by area in a collapsible block);
    12. Maestro, Manual QA, Key decisions (now 14), Future backend, Academic information, License.
  - **Outdated statements corrected:**
    - the Tech stack said Reanimated was "not used directly by app code";
    - Key decision 2 said RTK Query "provides refetch-on-reconnect", contradicting decision 10 (D13);
    - the test results were T37's (72 suites, 1184 tests);
    - "Maestro … covers the main journey" implied a run that never happened. Maestro is now marked **written but not run**, with no result claimed;
    - the folder tree listed `services/api` twice and lacked `hooks/use-hide-splash-screen`, `store/actions` and `devtools`, `test-utils/`, `test/`, `docs/` and `.maestro/`;
    - "Status" columns that marked everything "Implemented"/"Installed" were removed;
    - the Jest "worker failed to exit" note now says it isn't limited to cold runs (seen on warm runs under load in T42; no open handles in-band);
    - the prerequisites no longer require an emulator;
    - the "Typed routes" and "CSS imports" notes moved out of the Maestro section.
  - **New Key decisions:** no custom backend; shared token-based components; accessibility built into components; motion is cosmetic and optional. Existing decisions are kept, and D13 is reflected consistently.
  - **Accuracy verification:**
    - every quoted UI string was checked against the source with grep (offline banner, "Not available offline", "Couldn't update …", "You're still viewing saved content.", "Saved … · Last updated …", "N saved items · newest first", "Registration request sent", "Incorrect username or password.", Home section titles, tab titles);
    - `NEWS_FEED_LIMIT` = 20 and `APOD_HIGHLIGHT_DAYS` = 3;
    - versions come from `package.json`, scripts from `package.json` `scripts`, and the clone URL from `git remote -v`;
    - every listed package was confirmed by grep to be imported by app code.
  - **Screenshots:**
    - `docs/screenshots/README.md` is the capture guide: Expo Go on a phone, no emulator. It gives required states, steps and filenames: `login.png`, `home.png`, `details.png`, `favourites.png`, `offline-home.png`, `profile.png`, plus optional `register.png` and `offline-not-available.png`.
    - **None captured.** The README lists them as "Pending capture" with no image links.
  - **Link check:** a script (GitHub slug rules) found 35 links in README.md with 0 broken anchors or missing files, and 0 active image references.
  - **Checks (actual):**
    - First coverage run: 12 suites failed, all environmental. There were 12 × 15 s timeouts, and suites failed to start with Windows `realpath` "unknown error"s on existing files, under heavy machine load (491 s).
    - **Re-run (warm):** `npx jest --coverage`: 75/75 suites and 1249/1249 tests pass, Jest exit 0 (113 s). Statements 98.54%, branches 97.05%, functions 97.86%, lines 98.72%.
    - `npm run lint`: 0 problems. `npx tsc --noEmit`: exit 0.
    - `npx expo export --platform android` (to a temp dir): exit 0.
    - `npx expo-doctor`: 20/20. `npx expo install --check`: up to date. `git diff --check`: clean.
  - **Open for the user:**
    - capture the screenshots (T43 follow-up: then the README gallery is added). **Done on 2026-12-16, see below;**
    - `LICENSE` is still the Expo template's MIT file (Copyright 650 Industries). The README now says so; replacing it is the user's decision.
  - **Screenshots update (2026-12-16):**
    - **Files:** the user captured six screenshots in Expo Go on their physical Android phone and committed them (`7011170`): `login.jpg`, `home.jpg`, `details.jpg`, `favourites.jpg`, `offline-home.jpg`, `profile.jpg`.
      - They are JPG, **not** the `.png` names the guide had proposed. They were kept as captured: not converted, edited or resized.
      - Checked by parsing the JPEG headers: all are valid baseline JPEGs with an end-of-image marker, 1080 × 2400 (9:20), 196–860 KB.
    - **Contents, inspected visually:**
      - **Exact match** with the requested state: `login`, `favourites` (2 items, news + APOD, newest first) and `profile`.
      - **`home`:** the greeting and the APOD card are visible, but the news cards start just below the visible area (only the "Space news" heading shows).
      - **`details`:** a news article with every field, but the heart is the **outline** (not saved) rather than the filled state requested.
      - **`offline-home`:** shows the airplane-mode icon and the offline banner, but **no "Saved … · Last updated" label**. The label renders between the APOD heading and the card (`apod-highlight.tsx`, `feed.origin === 'cache'`), and that area is visible. So this is in-memory live data after going offline, not the cold-start saved-list state.
    - **Docs:**
      - README "Screenshots": the pending table became a 2 × 3 gallery (`<img>` at width 240, with descriptive alt text). Each caption describes only what is visible. A note explains why the offline screenshot has no "Last updated" label.
      - The "screenshots" item was removed from the README status note.
      - `docs/screenshots/README.md` was rewritten: a status table per file (✅ or ⚠️ with the reason), the offline note, optional recaptures, and how to replace a file (same `.jpg` name).
    - **Checks:**
      - all 6 referenced images exist, and every image in the folder is referenced;
      - 0 `.png` references to the six screenshots remain in any Markdown file;
      - README link and anchor check: 0 problems;
      - `git diff --check`: clean.
      - No app checks were run (documentation only).
    - **Optional (user):** recapture `offline-home.jpg` after an offline cold start, `details.jpg` with the heart filled, and `home.jpg` with a news card visible. The steps are in the guide.

## T44 — AI_USAGE.md finalisation
- **Status:** COMPLETED (2026-12-15)
- **Objective:** Ensure AI_USAGE.md contains real examples, including at least one corrected AI output with reasons.
- **Prerequisites:** T43. The T43 README is complete; its screenshots are pending, which T44 doesn't depend on.
- **Expected outcome:** Assignment documentation requirement met.
- **Outcome:**
  - **`AI_USAGE.md` reorganised.** Sections: Summary; AI tools used; How the work was organised; Who did what; How AI output was reviewed and verified; Corrected AI output; Limitations and things the AI did not verify; Task log.
    - "Who did what" separates AI-generated implementation, AI-assisted investigation, AI-assisted planning (ChatGPT), developer decisions (D5, D8, D10 name only, D12, the bonus choice; D6 approval not recorded) and developer verification.
    - Every existing log row was kept word for word, apart from these changes:
      - the T00 row: "Pending review" became "reviewed and committed (`6fdcc31`)", and the T00 notes were folded in;
      - the cross-references now link to the four corrections;
      - the T40 row has a dated note (below);
      - a T44 row was added.
    - A stale statement was fixed: the developer was said to run the app "on a device or emulator", but no emulator was used.
  - **Corrected AI output, four case studies** (context, initial output, problem, correction, reasoning, verification):
    1. **T12:** the ChatGPT-prepared prompt specified `getCurrentUser` as an RTK Query query with the access token as its argument, which would have stored the token in Redux. It became a mutation.
       - Verified by `auth-api.ts` (`build.mutation`), the auth-api test "keeps the access token (its argument) and the password out of the Redux state", and RTK's `buildSlice.ts` (`originalArgs`).
    2. **T14 → T14a:** Claude's `Screen` used `flex: 1` on the ScrollView content. All tests passed, but **the developer found on the phone** that the Register form couldn't scroll. It became `flexGrow: 1`.
       - Verified by `screen.tsx` and the regression tests in `screen-test.tsx` and `auth-screen-layout-test.tsx`.
       - The T14a device re-test is still recorded as pending; this is stated in the document.
    3. **T26:** the ChatGPT-prepared prompt named `src/app/discovery/[id].tsx`, which would have been outside the auth guard. The existing protected `src/app/(app)/discovery/[id].tsx` was used instead.
       - Verified: only that file exists, and `navigation-test.tsx` and `details-flow-test.tsx` cover it.
    4. **T40 → T43:** the README (commit `c548075`, Key decision 2) said *"RTK Query provides … refetch-on-reconnect"*, which contradicts D13. T40's log said this claim had been corrected, but this occurrence was missed until T43.
       - Verified: no `setupListeners`/`refetchOnReconnect` call exists in `src/` (only an explanatory comment in `reconnect-refresh.ts`), and `reconnect-refresh-test.ts` covers the listener.
    - Initial outputs from prompts are labelled paraphrases, because prompts are not stored in the repository. Correction 4 quotes the committed README.
    - The Maestro wording fix (T38 → T43) and the smaller self-corrections are listed separately, marked as AI self-corrections, not human corrections.
  - **New finding, recorded rather than silently fixed:** the T40 AI_USAGE row claimed the refetch-on-reconnect README claim had been corrected, but one occurrence remained until T43. The row now carries an annotation, not a rewrite.
  - **Consistency note:** T40 got a dated update recording the user's report, in the T41 prompt, that the phone QA behaved as expected, with no per-item results.
  - **Checks (actual):**
    - A link and anchor check (GitHub slug rules) found 11 links in `AI_USAGE.md` with 0 problems; `README.md` re-checked at 35 links with 0 problems.
    - Every repository path in `AI_USAGE.md` exists, except the two that are meant not to (the wrong T26 route) and `buildSlice.ts`, which is RTK Query library source, found at `node_modules/@reduxjs/toolkit/src/query/core/buildSlice.ts` and still storing `originalArgs`.
    - The heading hierarchy is checked (one H1, H2 sections, H3 case studies).
    - `git diff --check`: clean.
    - **No app checks were run** (documentation only).
  - **Remaining gaps:**
    - the chat prompts and transcripts are not in the repository;
    - per-item results of the T40 phone QA, and the T14a re-test, were not recorded;
    - the Maestro flow has not been run;
    - the screenshots are pending (T43).
  - **T45 prerequisites (T40) are satisfied.** T45 needs the user to log in to Expo/EAS interactively. Not started.

## T45 — Release build verification
- **Status:** COMPLETED (2026-12-16). The EAS preview APK was built, installed on the user's physical Android phone, and every smoke test was reported PASS by the user.
- **Objective:** Produce an installable Android build (EAS preview APK) and verify it.
- **Prerequisites:** T40
- **Scope:** `npx eas-cli@latest build:configure` / `eas.json` preview profile (user must log in to Expo — interactive); build; user installs and smoke-tests including offline flow.
- **Checks:** Build succeeds; user smoke test.
- **Expected outcome:** App runs outside the dev server.
- **Outcome:**
  - **Initial audit:**
    - Expo SDK 58 (`expo ~58.1.3`), React Native 0.88.2. Name `Orbitly`, slug `ORBITLY`, scheme `orbitly`, version 1.0.0.
    - Icons and splash from T41. Plugins: `expo-router`, `expo-splash-screen`, `expo-secure-store` (the Android backup exclusion).
    - **No** `eas.json`, **no** EAS project ID or owner, **no** `android.package`, no `android/` or `ios/` folders (CNG). No build-time environment variables or secrets (none are used since T22).
  - **User approvals** (asked before acting, through the CLI's prompts explained in chat):
    - Android package **`com.hansanauom.orbitly`**: D10 updated in `CLAUDE.md`. The slug stays `ORBITLY`.
    - EAS project owned by the personal account **`hansana47`**. The login can also use the team `hansana47s-team`; it was not chosen.
    - Create and link the project **without** uploading a dashboard icon (`--no-icon`).
    - **Generate an EAS-managed Android keystore**, stored on Expo's servers. It is not in the repository.
  - **EAS CLI:** used through npx and **pinned to `eas-cli@28.4.0`**.
    - The first call was cut off by a 180 s `timeout` and left a truncated file in the npx cache (`semver/internal/re.js` → `SyntaxError: Unexpected end of input`). Deleting that single npx cache folder fixed it.
    - During the task, `eas-cli@latest` became 28.4.1, which failed to install (`ETARGET`: `@expo/eas-json@28.4.1` not published), so 28.4.0 was used throughout.
  - **Files changed:**
    - **`eas.json` (new):** `cli.version` `>= 28.0.0`, `cli.appVersionSource` `local` (the version stays in `app.json`), and a single `preview` profile with `distribution: internal` and `android.buildType: apk`.
      - There is no development profile (it would need `expo-dev-client`, which isn't installed) and no production profile (not needed for the assignment).
    - **`app.json`:** `android.package`; `extra.eas.projectId` `496cf084-f2d3-4aa3-b426-76fae7c68a43`; `owner` `hansana47`.
      - `eas init` also wrote `extra.router.asyncRoutes.web: true`. That value is the `expo-router` plugin's own default (checked in `withRouter.js`, `normalizeAsyncRoutesProp`), so the duplicate was removed.
      - `npx expo config --type public` still shows it, applied by the plugin, so behaviour is unchanged.
    - **`CLAUDE.md`:** D10 and the EAS notes in §3.12.
  - **Commands:**
    - `npx eas-cli@28.4.0 whoami`: logged in as `hansana47`. The user logged in interactively; no credentials were shared.
    - `npx eas-cli@28.4.0 init --account hansana47 --no-icon --non-interactive`: "Created @hansana47/ORBITLY", "Project successfully linked (ID: 496cf084-…)".
    - `npx eas-cli@28.4.0 build --platform android --profile preview --non-interactive --no-wait --message "T45 preview APK"`:
      - "Using remote Android credentials (Expo server)", "Created keystore";
      - the project was uploaded (1.6 MB);
      - no EAS environment variables exist for `preview`.
  - **Build:** ID **`f3470e5a-fa81-4122-9e30-73b69f9665ae`**, https://expo.dev/accounts/hansana47/projects/ORBITLY/builds/f3470e5a-fa81-4122-9e30-73b69f9665ae.
    - `build:view` showed `IN_QUEUE` at 18:32 UTC and `IN_PROGRESS` at 18:40 UTC: Android, profile preview, internal distribution, version 1.0.0, versionCode 1, SDK 58.0.0.
    - The background status watcher was stopped by Claude Code because the PC was low on memory, and wasn't restarted.
    - The **final status "Succeeded" and the APK artifact were confirmed by the user** on the EAS build page.
  - **Upload contents:** checked before upload. Git-tracked and untracked non-ignored files only: `.env*.local`, `node_modules/`, `coverage/` and `.expo/` are ignored, and the tracked `.claude/settings.json` and `.vscode/` contain no secrets.
  - **Installation (user):**
    - Installing through the build page's Install/QR link failed on the phone: Android said "App not installed as package appears to be invalid".
    - Downloading the APK on the PC, copying it to the phone and installing it from there **succeeded**.
    - The failure was **not investigated further** at the user's instruction, and no configuration was changed: the same APK installed fine. The likely cause (an incomplete or interrupted download on the phone) is **unconfirmed**.
  - **Physical-device smoke test:** the user ran the APK on their Android phone with no Metro or dev server running and reported **PASS for every item**. The group results:
    - **A — standalone launch:** A1 opened from the app drawer, with Orbitly icon and splash and no crash; A2 no Expo Go, Metro or developer UI; A3 the launcher icon is the Orbitly emblem.
    - **B — authentication:** B1 logout to Login; B2 demo sign-in → Home, "Hello, Emily", tabs; B3 logout; B4 sign in again.
    - **C — main functionality:** C1 Home order and content; C2 pull-to-refresh; C3 APOD Details; C4 news Details and in-app browser; C5 favourite added, heart pops; C6 Favourites tab; C7 removal, heart dips, empty state; C8 two favourites saved; C9 Profile.
    - **D — offline:** D1 banner in airplane mode; D2 banner on all tabs; D3 offline cold start with saved lists, "Last updated" and no errors; D4 news and APOD Details offline (uncached images as placeholders); D5 favourites open offline; D6 "Read full article" offline doesn't crash; D7 the banner clears and both sections refresh by themselves on reconnection.
    - **E — persistence:** E1 the session is restored on reopen; E2 favourites kept; E3 still signed in and favourites kept after a phone restart; E4 favourites kept across logout and login; E5 logout → reopen shows Login.
    - This also verifies the T41 icon and splash and the T42 animations on an installed build.
  - **Automated vs manual:**
    - No application code changed in T45, so the test suite wasn't re-run. T42's run, 75 suites and 1249 tests passing, still applies to this code.
    - Configuration checks after the changes: `npx expo config --type public` resolves (package, owner, projectId); `npx expo-doctor` 20/20; `npx expo install --check` up to date; `eas.json` is valid JSON; `git diff --check` clean.
    - All device results above are the **user's manual reports**.
  - **Limitations:**
    - "Not available offline" for a never-saved item can't be reached by normal navigation; it is covered by automated tests only (`offline-details-flow-test.tsx`).
    - The refresh-failure notice was not tested on the device (it needs a single blocked host; README checklist D).
    - The build is a **preview** (internal distribution), not a store release.
    - The iOS build is not covered.
    - The install-link failure is unexplained (see above).
  - **T46 prerequisites (T43, T45):** T45 is complete. T43's README is complete, but its **screenshots are still pending**, and the demo script doesn't depend on them. T46 not started.

## T46 — Demo video preparation
- **Status:** NOT STARTED
- **Objective:** Script and checklist for a ≤3-minute narrated demo (features + technical walkthrough).
- **Prerequisites:** T43, T45
- **Scope:** `docs/demo-script.md` with timed segments: auth, Home, Details, favourites, offline demo (airplane mode), architecture/state/offline code walkthrough.
- **Expected outcome:** User records and uploads the video.

---

## Notes / follow-ups
- Assignment PDF and SRS PDF were not available in the repository during T00 — if added later, re-check this plan against them.
- `.github/modernize/` (local tooling folder, untracked/ignored) is not part of the app; exclude from lint.
- NASA APOD outage (503) observed 2026-12-13 — re-check in T22.
