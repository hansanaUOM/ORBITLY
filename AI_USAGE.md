# AI Usage — Orbitly

This document records how AI tools were used to develop Orbitly (IN3210 Assignment 2), how their output was reviewed, and where it was corrected or changed. It is updated throughout the project.

## AI tools used

| Tool | Role |
|---|---|
| **Claude Code** (Anthropic CLI, Claude Opus model) | Inspects the repository, writes documentation, and implements the planned tasks in `IMPLEMENTATION_PLAN.md` one task at a time. Runs type checks, lint and tests, and reports the results. |
| **ChatGPT** (OpenAI) | Helps with planning and writes the task prompts given to Claude Code, based on Claude's completion reports. |

## How AI assistance is used

- **Planning and documentation:** the project documentation (`CLAUDE.md`, `IMPLEMENTATION_PLAN.md`, `README.md`, this file) was drafted by Claude Code from the assignment requirements and an inspection of the Expo starter repository.
- **Small, reviewable tasks:** the work is split into small tasks (T01–T46). Each task is requested separately, and the developer reviews it before deciding to continue.
- **Verification over memory:** the AI is instructed (in `CLAUDE.md`) to check current Expo SDK 58 documentation and live API responses rather than relying on its training data.
- **Restrictions:** the AI may not perform Git operations (commits, pushes, branches). The developer does all version control manually.

## Human review and testing responsibilities

The developer (student) is responsible for:

- Reading and understanding all AI-generated code and documentation before accepting it.
- Running the app on a device or emulator and following the manual verification steps in each task report.
- Approving or rejecting architectural decisions proposed by the AI (see `CLAUDE.md` §10).
- Checking that the AI's claims (for example "tests pass") match what actually happens.
- All Git commits and the final submission.

## Changes and corrections to AI-generated output

> Only real examples are recorded here. Each entry states what the AI produced, what was changed, and why.

| # | Date | Task | AI output | Change made | Reason |
|---|---|---|---|---|---|
| 1 | 2026-12-13 | T12 (recorded in T13) | The AI-generated T12 task prompt (prepared with ChatGPT) asked for the "get current user" endpoint (`GET /auth/me`) to take the **access token as its argument**, with an example hook `useGetCurrentUserQuery`, i.e. an RTK Query **query**. | Claude Code implemented `getCurrentUser` as an RTK Query **mutation** (`useGetCurrentUserMutation`) and documented why. The developer reviewed the explanation and approved recording it here. | RTK Query stores a query's arguments in Redux state (`originalArgs`) and in its cache key, so a query taking the access token would have kept the token in Redux. That breaks the project's rule that tokens live only in SecureStore. Claude confirmed this in RTK's source (`buildSlice.ts`): mutations don't store their arguments in state. Tests now check that the Redux state contains no token after the call. |
| 2 | 2026-12-13 | T14 → T14a | Claude Code's shared `Screen` component (written in T07, extended in T13) put `flex: 1` in the ScrollView's `contentContainerStyle`. All of Claude's automated tests passed. | **The developer's manual test in Expo Go (Android)** found that the Register form's lower fields and its Create account button were unreachable and hidden by the keyboard. Claude traced the cause and changed the scroll container to `flexGrow: 1` without `flex: 1`. It added regression tests that fail against the old code, and a `CLAUDE.md` rule. | `flex: 1` pins a ScrollView's content to the screen height, so longer forms can't scroll. Jest doesn't simulate real layout, scrolling or the keyboard, so only on-device testing could reveal this. It shows why AI-generated UI code needs manual verification on a real device. |

### Notes from verification during planning (T00)

During T00, the AI checked several assumptions against current sources instead of relying on its training data. The results changed the plan. These are recorded for transparency. They are **not** human corrections of AI output:

- `@expo/vector-icons` is described as "will be deprecated" in the Expo SDK 58 icon guide, so the plan targets `@react-native-vector-icons/feather` and checks it in T05.
- A live test showed that DummyJSON's `/users/add` does not persist users (a newly added user can't log in). The registration flow was planned around this.
- NASA APOD returned HTTP 503 during checks, so the Home screen was designed so that the news feed doesn't depend on APOD.

## Ongoing log

Add entries below as development progresses (prompt summary → AI output → review outcome).

| Date | Task | Summary |
|---|---|---|
| 2026-12-13 | T00 | Claude Code inspected the Expo starter repository and created the project documentation and implementation plan. Pending review by the developer. |
| 2026-12-13 | T01 | Claude Code configured ESLint via `npx expo lint` and added a `typecheck` script. Reviewed and committed by the developer. |
| 2026-12-13 | T02 | Claude Code set up Jest and RNTL. **AI self-correction (not yet a human correction):** the install command Claude itself had written into the T00 docs (`npx expo install … -- --dev`) put the test packages into `dependencies` when run from Git Bash. Claude noticed this in `package.json`, moved them to `devDependencies`, and updated `CLAUDE.md`. It also found that the plan had missed a required package (`test-renderer`, needed by RNTL v14) and a required tsconfig change (TypeScript 6 needs `"types": ["jest"]`). |
| 2026-12-13 | T12 | Claude Code implemented the DummyJSON auth endpoints. It identified that the prompt's suggested token-argument *query* would store the token in Redux and used a mutation instead (correction #1 above). |
| 2026-12-13 | T13 | Claude Code built the Login screen and sign-in flow. The session is saved to SecureStore inside the login request before sign-in completes. Claude also checked the prompt's DevTools concern: the password **does** appear in dispatched action metadata, though not in state, so a DevTools action sanitizer was added. |
| 2026-12-13 | T14 | Claude Code built the Registration screen (simulated DummyJSON registration, D5). |
| 2026-12-13 | T14a | The developer's on-device test found the Register form couldn't scroll (correction #2). Claude fixed the shared `Screen` scroll container and two sources of flaky tests: an RTK dev-check warning threshold, and the Jest test timeout. |
| 2026-12-14 | T21 | Claude Code implemented the Spaceflight News endpoints. **AI self-corrections (not human corrections):** one of Claude's own tests reused a single mocked `Response` for two requests (`mockResolvedValue`), so the second body was already consumed and the test failed. Claude fixed the test, not the code. `tsc` also rejected the tests' tag operations through `baseApi.util`, which doesn't know tag types added by `enhanceEndpoints`; they now use `newsApi.util`, and `CLAUDE.md` records the rule. Claude also deviated from the plan's "empty → error" wording (a genuinely empty page returns `[]` so Home's empty state is reachable) and flagged it for review. |
| 2026-12-14 | T22 | Claude Code migrated APOD to NASA's key-less APOD Basic API (the old endpoint was retired) and removed the NASA key configuration. **AI self-correction (not a human correction):** Claude's first test for "never more than `days` results" used entries that were mostly outside the requested date window. The window filter removed them, so deleting the `days` cap from the code still passed every test. Claude's own mutation check exposed this, and the test now uses entries inside the window, so it fails without the cap. |
| 2026-12-14 | T23 | Claude Code built the reusable `DiscoveryCard`. **AI self-correction (not a human correction):** Claude's first tests didn't cover a card that is reused for an item **without** an image after the previous item's image had failed. Its own mutation check showed that removing the `imageUrl !== null` check went unnoticed, and in that case the card would render an empty `Image` instead of the placeholder. Claude added a test for it. |
| 2026-12-14 | T24 | Claude Code built the Home news feed. **AI self-corrections (not human corrections):** (1) Claude's first version showed the "Space news" heading only after the articles had loaded, so Home was a bare spinner while loading and had no heading when offline. A router test exposed it, and the heading is now shown above the loading and error states too, which also lets T25 keep the APOD section visible when news fails. (2) Claude's own mutation check showed that an `&& !isFetching` guard was redundant (RTK's `isError` is already false during a retry), so it was removed rather than kept as untestable code. |
| 2026-12-14 | T25 | Claude Code added the greeting and the featured APOD to Home. **AI self-corrections (not human corrections):** (1) Claude's T24 `NewsFeed` showed its loading/error state in a different container from its list, so the header remounted whenever the news state changed. With the APOD section in that header, RTK Query silently re-requested a failed APOD on news events, breaking the required independence. Claude's own test caught it (2 APOD requests instead of 1), and `NewsFeed` now always renders one list. A mutation test re-creating the remount fails. (2) Claude's T24 router test cleanup cleared fake timers in a way that left the shared store unable to notify the UI, so a later test failed; the screen kept "Loading" while the store said "rejected". Claude traced it to RTK's batched notifications and fixed the cleanup, documenting the rule in `CLAUDE.md`. (3) A T24 test left a request unanswered, which kept Jest from exiting cleanly; fixed. |
| 2026-12-14 | T26 | Claude Code built the Details screen. **Correction of AI-generated input:** the T26 task prompt (prepared with ChatGPT) named the route file `src/app/discovery/[id].tsx`. Claude checked the repository, found the real route at `src/app/(app)/discovery/[id].tsx` (inside the protected `(app)` group), and updated that file instead of creating a new, unprotected route. **AI self-corrections:** (1) one of Claude's resolver tests assumed a loading state right after an async render; RNTL 14 had already delivered the mocked response, so that assertion was replaced by a dedicated in-flight test. (2) In Claude's mutation check, one sed pattern matched nothing and only changed line endings, so a mutation looked like it had survived. Claude inspected the diff, found the tool error, and re-ran the mutation properly (it was caught). |
| 2026-12-14 | T27 | Claude Code added favourites state and per-user AsyncStorage persistence. **AI self-corrections (not human corrections):** (1) Claude's first design used one storage queue per store, so a slow read or pending write for one user blocked another user's favourites from loading. Its own race-condition tests exposed this (they hung), and the queue is now per storage key. (2) In the mutation check, two mutations were mislabelled in Claude's script. Claude re-read what each actually changed before reporting, so the result stated (one stale-read guard alone is covered by the other, and removing both is caught) is accurate. (3) Claude found that AsyncStorage's official Jest mock treats a stored empty string as missing, and adjusted that one test instead of the production code. |
| 2026-12-14 | T28 | Claude Code added the favourite heart to cards and Details. **AI self-corrections (not human corrections):** (1) A new router test passed alone but broke the tests after it. Claude's first two explanations were wrong: driving `router.back()` from the test, then using a synchronous `act`. Both changes were reverted. Reading the actual errors showed the real cause: an async `waitFor` callback reading storage under fake timers overlapped React's `act` scopes. The fix, and a rule for future tests, are now in `CLAUDE.md`. (2) One of Claude's queries also matched the Details heart, which has the same label as the card heart, while checking Home underneath; it now selects by the card's test ID. |
