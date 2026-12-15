# AI Usage — Orbitly

This document records how AI tools were used to build Orbitly (IN3210 Assignment 2), how their output was reviewed and verified, and where it was corrected.

All examples come from the project's own records: task outcomes in [`IMPLEMENTATION_PLAN.md`](./IMPLEMENTATION_PLAN.md), rules and decisions in [`CLAUDE.md`](./CLAUDE.md), the source code and tests, and the Git history. The prompts themselves are not stored in the repository. Where the exact wording of an AI output is not available, it is **paraphrased and labelled as such**.

## Summary

- **Most of the code and documentation was written by an AI coding assistant (Claude Code)**, one small planned task at a time. A second AI tool (ChatGPT) helped the developer plan and write the task prompts.
- **The developer** decided what to build, approved or rejected the proposed decisions, reviewed each task report, tested the app on a physical phone, and made every Git commit.
- **AI output was not accepted on trust.** Every task ran type checks, lint and the test suite. Facts about APIs and libraries were checked against live responses, current documentation or library source. Anything that needs a real device was left for the developer to check by hand.
- **AI output was wrong several times.** Four corrections are described in detail [below](#corrected-ai-output). Many smaller self-corrections are listed in the [log](#task-log).

## AI tools used

| Tool | How it was used |
|---|---|
| **Claude Code** (Anthropic's command-line coding assistant, Claude Opus models) | Inspected the repository, wrote the project documentation and plan, and implemented the planned tasks (T00–T44) one at a time: code, tests, documentation. Ran type checks, lint, tests and Expo checks, and wrote a completion report for each task. |
| **ChatGPT** (OpenAI) | Helped the developer plan and turn each Claude Code completion report into the prompt for the next task. These prompts are themselves AI output, and were sometimes wrong (see corrections 1 and 3). |

No AI tool was used inside the app itself: Orbitly makes no AI or LLM calls.

## How the work was organised

1. **Planning (T00).** Claude Code inspected the Expo starter project and wrote `CLAUDE.md` (project rules), `IMPLEMENTATION_PLAN.md` (tasks T00–T46 with acceptance criteria), `README.md` and this file. The developer reviewed and committed them (commit `6fdcc31`).
2. **One task at a time.** For each task, the developer gave Claude Code a prompt, usually prepared with ChatGPT. Claude read `CLAUDE.md` and the plan, inspected the existing code, implemented **only** that task, ran the checks, and updated the plan and documentation.
3. **Report and review.** Each task ended with a report: what changed, the commands run and their **actual** results, what still needed manual checking, and a suggested commit message. The developer read it, tested where asked, and decided whether to continue.
4. **Git stayed with the developer.** `CLAUDE.md` §8 forbids the AI from committing, pushing, branching or changing history. The AI made no commits. Every commit in the history was made by the developer, either directly or by merging pull requests on GitHub.

## Who did what

| Category | Examples from this project |
|---|---|
| **AI-generated implementation** (Claude Code) | Application code, tests and fixtures; Jest, ESLint and Reanimated test configuration; the brand-asset generator script; `README.md`, `CLAUDE.md`, `IMPLEMENTATION_PLAN.md` and this file. |
| **AI-assisted investigation** (Claude Code) | Live API checks, for example:<br>• DummyJSON's `/users/add` does not persist users;<br>• NASA's old APOD API was retired, and its replacement APOD Basic API was checked.<br>Reading current Expo SDK 58, Reanimated and Maestro documentation. Reading library source when the docs were silent:<br>• RTK Query's `buildSlice.ts` for what it stores in state (T12);<br>• the `expo-splash-screen` plugin for Android splash sizing (T41). |
| **AI-assisted planning** (ChatGPT) | Task sequencing and the wording of task prompts. |
| **Developer decisions** | Choosing the assignment options. Approving decisions recorded in `CLAUDE.md` §10:<br>• simulated-registration flow (D5);<br>• dark-first design (D8);<br>• the "Orbitly" display name, while the slug change was **not** approved (D10);<br>• the switch to NASA's APOD Basic API (D12).<br>Choosing the bonus option (Reanimated, T42). Deciding when each task was accepted. For D6 (news-first Home), the plan notes that explicit approval was not recorded. |
| **Developer verification** | Running the app in Expo Go on a physical phone (Android in the recorded T14a test). The developer found the T14a scrolling defect this way (correction 2), and reported that the T40 manual QA run on the phone behaved as expected. Reviewing reports and diffs, and committing. |

## How AI output was reviewed and verified

- **Automated checks on every task.** `npm run typecheck`, `npm run lint` and `npm test` ran before each report, and their actual results were recorded in `IMPLEMENTATION_PLAN.md`.
  - Later tasks also ran `npx expo export --platform android`, `npx expo-doctor` and `npx expo install --check`.
  - Failures were reported as failures. For example, the first T37 and T43 coverage runs failed because of timeouts on a busy machine; this was recorded, and the runs were repeated.
- **Mutation checks.** In many tasks, Claude deliberately broke the code it had just written and confirmed that the new tests failed. This exposed tests that passed for the wrong reason (T22, T23, T34). It also confirmed that the T42 animation tests detect broken behaviour.
- **Checking facts against sources, not memory.** API behaviour was checked with live requests. Expo, Reanimated and Maestro behaviour was checked in current documentation or in the installed library source. The rule to do this is written into `CLAUDE.md` §3.10.
- **Checking documentation against code.** UI strings, constants and file paths quoted in the README were checked against the source with search tools (T40, T43).
- **Manual checks on a phone by the developer.** Jest can't reproduce:
  - the real keyboard or scrolling;
  - connectivity changes;
  - screen-reader speech;
  - how animations look.
  These were left to the developer, using the README's manual QA and offline checklists.

## Corrected AI output

Each case below is a genuine correction found in the project's records. "Initial AI output" is a paraphrase unless shown as a quotation.

### Correction 1 — Access token passed as a query argument (T12)

- **Context:** T12 added the DummyJSON auth endpoints with RTK Query, including "get current user" (`GET /auth/me`), which needs the access token.
- **Initial AI output** (paraphrase; the prompt is not stored): the T12 task prompt, prepared with ChatGPT, described `getCurrentUser` as an RTK Query **query** that takes the access token as its argument, with an example hook `useGetCurrentUserQuery`.
- **Problem:** RTK Query stores every query's arguments in Redux state (`originalArgs`) and in its cache key. A query taking the token would have put the access token into Redux. That breaks the project rule that tokens live only in SecureStore (`CLAUDE.md` §3.8, §5).
- **Correction:** Claude Code implemented `getCurrentUser` as a **mutation** (`useGetCurrentUserMutation`) and documented why. `login` and `registerUser`, which take passwords, were mutations for the same reason. In T17, `refreshSession` followed the same rule, which is now recorded in `CLAUDE.md` §3.15. A DevTools sanitizer was added in T13, because the password still appears in dispatched action metadata.
- **Reasoning:** the requirement is about where secrets are stored, not about which hook name is used. Claude confirmed in RTK Query's source (`buildSlice.ts`) that mutation state stores the request status and result, but not the arguments.
- **Verification:**
  - `src/features/auth/api/auth-api.ts` defines `getCurrentUser: build.mutation<AuthUser, string>`.
  - `src/features/auth/api/__tests__/auth-api-test.ts` serialises the whole Redux state after each call and asserts what it doesn't contain:
    - "keeps the access token (its argument) and the password out of the Redux state": no token, no password, and no query entry at all;
    - a login test: no access token, refresh token or password.
  - `src/store/__tests__/devtools-test.ts` checks the redaction.
  - Recorded in `IMPLEMENTATION_PLAN.md` T12 ("`getCurrentUser` is a mutation, not a query").
  - The developer reviewed the explanation and approved recording it here.

### Correction 2 — Forms that couldn't scroll, found on the phone (T14 → T14a)

- **Context:** the shared `Screen` component wraps every form in a ScrollView. The Register screen has six fields.
- **Initial AI output:** Claude Code's `Screen` (written in T07, extended in T13) put `flex: 1` in the ScrollView's `contentContainerStyle`. **All automated tests passed.**
- **Problem:** the developer tested the Register screen in **Expo Go on an Android phone**. The confirm-password field and the Create account button couldn't be reached, and a focused lower field stayed hidden under the keyboard. `flex: 1` pins the scroll content to the screen height, so a long form can't scroll.
- **Correction:** the scroll content container now uses `flexGrow: 1` and never `flex: 1`. This keeps short content centred and lets long content scroll. A `CLAUDE.md` rule (§3.14) forbids `flex: 1` there.
- **Reasoning:** Jest doesn't lay out, scroll or show a keyboard, so the defect was invisible to the automated tests. This case shows why AI-generated UI code needs testing on a real device.
- **Verification:**
  - `src/components/ui/screen.tsx` uses `flexGrow: 1`, with a comment pointing to the T14a bug.
  - Regression tests that fail against the old style: `src/components/ui/__tests__/screen-test.tsx` ("no flex: 1 on the content container, T14a") and `src/__tests__/auth-screen-layout-test.tsx`.
  - **Limitation:** the T14a entry in the plan still says the developer's re-test of the fix on the phone was pending. Later, the developer reported that the T40 phone checklist, which includes registration, behaved as expected, but per-item results were not recorded.

### Correction 3 — Wrong route path in a task prompt (T26)

- **Context:** T26 built the Details screen.
- **Initial AI output** (paraphrase; the prompt is not stored): the T26 prompt, prepared with ChatGPT, named the route file `src/app/discovery/[id].tsx`.
- **Problem:** the existing Details route is `src/app/(app)/discovery/[id].tsx`, inside the `(app)` group that only signed-in users can reach (`Stack.Protected`). Creating the file the prompt named would have added a second, **unprotected** Details route outside the auth guard.
- **Correction:** Claude Code checked the repository first and implemented Details in the existing protected route.
- **Reasoning:** the assignment requires a separate auth flow, and `CLAUDE.md` §3.6 defines the route structure.
- **Verification:**
  - Only `src/app/(app)/discovery/[id].tsx` exists; there is no `src/app/discovery/`.
  - `src/__tests__/navigation-test.tsx` checks that protected deep links redirect to Login when signed out, and `src/__tests__/details-flow-test.tsx` covers Details by ID.
  - Recorded in `IMPLEMENTATION_PLAN.md` T26 (Route).

### Correction 4 — Documentation contradicting a design decision (T40 → T43)

- **Context:** in T35, Orbitly refreshes the news and the picture of the day after a reconnection with its **own** store listener (decision D13). It deliberately doesn't use RTK Query's built-in `refetchOnReconnect`.
- **Initial AI output** (quotation from the README Claude Code had written; version in commit `c548075`, Key decision 2): *"RTK Query provides caching, loading and error states and refetch-on-reconnect."*
- **Problem:** this contradicted decision D13 and the code. The app never enables `setupListeners` or `refetchOnReconnect`.
  - The T40 QA pass corrected the same claim elsewhere in the README, and its log entry said it had been corrected.
  - But it **missed this occurrence** in Key decision 2.
- **Correction:** the T43 README review found it. Key decision 3 (renumbered) now lists only caching, loading/error state and de-duplication. Key decision 10 and the State management section explain the dedicated listener.
- **Reasoning:** the README is the document an assessor reads first, and a design decision described two different ways in it is misleading.
- **Verification:**
  - The current `README.md` mentions `refetchOnReconnect` only as "not used".
  - No `setupListeners` or `refetchOnReconnect` call exists in `src/`: the only match is a comment in `src/features/offline/reconnect-refresh.ts` explaining why it isn't used.
  - `src/features/offline/__tests__/reconnect-refresh-test.ts` tests the listener's behaviour.
  - **Lesson:** "corrected" in a log is a claim too, and it was wrong here.

### Other corrections in the project records

- **Maestro described as more than it was (T38 → T43):**
  - the README said the Maestro flow "covers the main journey on a real emulator", although the flow has **never been run**;
  - it is now labelled "written but not run", and no Maestro result is claimed anywhere.
- **Smaller self-corrections:**
  - tests that passed for the wrong reason (T22, T23);
  - wrong first explanations of a test failure (T28);
  - a re-render bug caught by a development check (T34);
  - a masked exit code in a background command (T43).
  - These are listed per task in the [log](#task-log), marked "AI self-correction (not a human correction)". The AI found and fixed them itself, so they aren't presented as developer reviews.

## Limitations and things the AI did not verify

- **No custom backend.** Orbitly calls public APIs (DummyJSON, Spaceflight News, NASA APOD Basic) directly and stores data on the device. No server was built.
- **Device-only behaviour** (keyboard, scrolling, real connectivity changes, screen readers, animations, image caching) couldn't be verified by the AI. It was checked by the developer in Expo Go. Where results weren't recorded item by item, this document says so.
- **The Maestro end-to-end flow has not been run.** It needs an emulator or a USB-debugging device.
- **Installed-app icon and native splash** (T41) can't be seen in Expo Go. They will be checked on the release build (T45).
- **README screenshots** are pending. They must be real captures from the developer's phone, and the AI did not create, mock up or generate any.
- **Exact prompts and chat transcripts** are not kept in the repository, so initial outputs from prompts are paraphrased from the task records.
- **Credentials:** the only credentials in the documentation are DummyJSON's public demo account (`emilys` / `emilyspass`). No API keys are used.

## Task log

One entry per task where AI use or a review outcome is worth recording. Tasks with nothing notable are omitted, and the plan has the full task outcomes. "AI self-correction" marks a problem the AI found and fixed itself, which is not presented as a human correction.

| Date | Task | Summary |
|---|---|---|
| 2026-12-13 | T00 | Claude Code inspected the Expo starter repository and created the project documentation and implementation plan. The developer reviewed and committed them (`6fdcc31`). During planning, assumptions were checked against current sources rather than training data. **This was verification, not correction:**<br>• `@expo/vector-icons` is described as "will be deprecated" in the SDK 58 icon guide;<br>• DummyJSON's `/users/add` does not persist users;<br>• NASA APOD returned HTTP 503. |
| 2026-12-13 | T01 | Claude Code configured ESLint via `npx expo lint` and added a `typecheck` script. Reviewed and committed by the developer. |
| 2026-12-13 | T02 | Claude Code set up Jest and RNTL. **AI self-correction (not yet a human correction):** the install command Claude itself had written into the T00 docs (`npx expo install … -- --dev`) put the test packages into `dependencies` when run from Git Bash. Claude noticed this in `package.json`, moved them to `devDependencies`, and updated `CLAUDE.md`. It also found that the plan had missed a required package (`test-renderer`, needed by RNTL v14) and a required tsconfig change (TypeScript 6 needs `"types": ["jest"]`). |
| 2026-12-13 | T12 | Claude Code implemented the DummyJSON auth endpoints. It identified that the prompt's suggested token-argument *query* would store the token in Redux and used a mutation instead ([correction 1](#correction-1--access-token-passed-as-a-query-argument-t12)). |
| 2026-12-13 | T13 | Claude Code built the Login screen and sign-in flow. The session is saved to SecureStore inside the login request before sign-in completes. Claude also checked the prompt's DevTools concern: the password **does** appear in dispatched action metadata, though not in state, so a DevTools action sanitizer was added. |
| 2026-12-13 | T14 | Claude Code built the Registration screen (simulated DummyJSON registration, D5). |
| 2026-12-13 | T14a | The developer's on-device test found the Register form couldn't scroll ([correction 2](#correction-2--forms-that-couldnt-scroll-found-on-the-phone-t14--t14a)). Claude fixed the shared `Screen` scroll container and two sources of flaky tests: an RTK dev-check warning threshold, and the Jest test timeout. |
| 2026-12-14 | T21 | Claude Code implemented the Spaceflight News endpoints. **AI self-corrections (not human corrections):** one of Claude's own tests reused a single mocked `Response` for two requests (`mockResolvedValue`), so the second body was already consumed and the test failed. Claude fixed the test, not the code. `tsc` also rejected the tests' tag operations through `baseApi.util`, which doesn't know tag types added by `enhanceEndpoints`; they now use `newsApi.util`, and `CLAUDE.md` records the rule. Claude also deviated from the plan's "empty → error" wording (a genuinely empty page returns `[]` so Home's empty state is reachable) and flagged it for review. |
| 2026-12-14 | T22 | Claude Code migrated APOD to NASA's key-less APOD Basic API (the old endpoint was retired) and removed the NASA key configuration. **AI self-correction (not a human correction):** Claude's first test for "never more than `days` results" used entries that were mostly outside the requested date window. The window filter removed them, so deleting the `days` cap from the code still passed every test. Claude's own mutation check exposed this, and the test now uses entries inside the window, so it fails without the cap. |
| 2026-12-14 | T23 | Claude Code built the reusable `DiscoveryCard`. **AI self-correction (not a human correction):** Claude's first tests didn't cover a card that is reused for an item **without** an image after the previous item's image had failed. Its own mutation check showed that removing the `imageUrl !== null` check went unnoticed, and in that case the card would render an empty `Image` instead of the placeholder. Claude added a test for it. |
| 2026-12-14 | T24 | Claude Code built the Home news feed. **AI self-corrections (not human corrections):** (1) Claude's first version showed the "Space news" heading only after the articles had loaded, so Home was a bare spinner while loading and had no heading when offline. A router test exposed it, and the heading is now shown above the loading and error states too, which also lets T25 keep the APOD section visible when news fails. (2) Claude's own mutation check showed that an `&& !isFetching` guard was redundant (RTK's `isError` is already false during a retry), so it was removed rather than kept as untestable code. |
| 2026-12-14 | T25 | Claude Code added the greeting and the featured APOD to Home. **AI self-corrections (not human corrections):** (1) Claude's T24 `NewsFeed` showed its loading/error state in a different container from its list, so the header remounted whenever the news state changed. With the APOD section in that header, RTK Query silently re-requested a failed APOD on news events, breaking the required independence. Claude's own test caught it (2 APOD requests instead of 1), and `NewsFeed` now always renders one list. A mutation test re-creating the remount fails. (2) Claude's T24 router test cleanup cleared fake timers in a way that left the shared store unable to notify the UI, so a later test failed; the screen kept "Loading" while the store said "rejected". Claude traced it to RTK's batched notifications and fixed the cleanup, documenting the rule in `CLAUDE.md`. (3) A T24 test left a request unanswered, which kept Jest from exiting cleanly; fixed. |
| 2026-12-14 | T26 | Claude Code built the Details screen. **Correction of AI-generated input:** the T26 task prompt (prepared with ChatGPT) named the route file `src/app/discovery/[id].tsx`. Claude checked the repository, found the real route at `src/app/(app)/discovery/[id].tsx` (inside the protected `(app)` group), and updated that file instead of creating a new, unprotected route ([correction 3](#correction-3--wrong-route-path-in-a-task-prompt-t26)). **AI self-corrections:** (1) one of Claude's resolver tests assumed a loading state right after an async render; RNTL 14 had already delivered the mocked response, so that assertion was replaced by a dedicated in-flight test. (2) In Claude's mutation check, one sed pattern matched nothing and only changed line endings, so a mutation looked like it had survived. Claude inspected the diff, found the tool error, and re-ran the mutation properly (it was caught). |
| 2026-12-14 | T27 | Claude Code added favourites state and per-user AsyncStorage persistence. **AI self-corrections (not human corrections):** (1) Claude's first design used one storage queue per store, so a slow read or pending write for one user blocked another user's favourites from loading. Its own race-condition tests exposed this (they hung), and the queue is now per storage key. (2) In the mutation check, two mutations were mislabelled in Claude's script. Claude re-read what each actually changed before reporting, so the result stated (one stale-read guard alone is covered by the other, and removing both is caught) is accurate. (3) Claude found that AsyncStorage's official Jest mock treats a stored empty string as missing, and adjusted that one test instead of the production code. |
| 2026-12-14 | T28 | Claude Code added the favourite heart to cards and Details. **AI self-corrections (not human corrections):** (1) A new router test passed alone but broke the tests after it. Claude's first two explanations were wrong: driving `router.back()` from the test, then using a synchronous `act`. Both changes were reverted. Reading the actual errors showed the real cause: an async `waitFor` callback reading storage under fake timers overlapped React's `act` scopes. The fix, and a rule for future tests, are now in `CLAUDE.md`. (2) One of Claude's queries also matched the Details heart, which has the same label as the card heart, while checking Home underneath; it now selects by the card's test ID. |
| 2026-12-15 | T33 | Claude Code added launch hydration of the saved feed and the cached-feed fallback on Home. **AI self-corrections (not human corrections):** (1) Claude's new hydration reads two AsyncStorage keys whenever a store is created. Existing favourites tests stubbed "the next `getItem` call", so three of them failed. Three more still passed, but their slow-read and read-failure stubs could now hit a feed-cache read instead of the favourites read they were meant to target. Claude did not just fix the failing ones: it added a by-key helper (`interceptNextRead`) and moved all eight stubs to the favourites key, with the assertions unchanged. (2) Claude's first hook tests were flaky (pass/fail between runs): they waited a fixed single tick for hydration and asserted right after a stubbed response. They now wait for the actual state with `waitFor`, and Claude traced a "Jest environment torn down" warning to hooks being unmounted after the API reset (RTK's removal timer outlived the file), then fixed the cleanup order. The rules are recorded in `CLAUDE.md`. |
| 2026-12-15 | T34 | Claude Code made Details work offline (RTK Query cache → saved feed → favourites, then "Not available offline") and made the image disk cache explicit. **AI self-corrections (not human corrections):** (1) Claude's first version of the resolver hook selected a new `{ item, source }` object on every call. React Redux's development check warned during Claude's own tests, and it would have re-rendered Details on every store update. It now compares with `shallowEqual`. (2) In Claude's mutation check, removing the "only the signed-in user's favourites" guard went unnoticed, because the favourites slice already clears the previous user's entries. Claude kept the guard as the resolver's own contract and added a selector-level test, which now catches its removal. |
| 2026-12-15 | T37 | Claude Code reviewed the test suite and filled gaps: 15 new tests (offline banner on Android/iOS, refresh notice reachability, stored-item validation, favourites order, collapsing feed-cache writes) and coverage collected from all production files. **AI self-corrections (not human corrections):** (1) the first coverage run reported 19 failures; Claude showed they were all timeouts from Jest re-transforming files (cold cache), not test defects, and a warm re-run passed. (2) It found that `coverage/` was not gitignored, and that the README claimed only `*-test` files are collected, which an earlier task had already shown to be wrong. |
| 2026-12-15 | T38 | Claude Code wrote the optional Maestro flow and its README instructions. It could **not** run the flow (no emulator), and says so; the flow stays unverified. Claude checked the current Maestro docs instead of relying on memory, and found that `text:` selectors are regular expressions. It therefore compares live article titles with `copyTextFrom` + `assertTrue` rather than using them as selectors. |
| 2026-12-15 | T39 | Claude Code audited accessibility, touch targets and responsiveness by source inspection and tests, and fixed two defects (iOS field-error announcements; truncated button labels). **AI self-correction (not a human correction):** a new test failed only when run with the rest of its file. Instead of loosening it, Claude traced the cause: React Native's Jest setup already mocks `AccessibilityInfo` with `jest.fn()`, and `spyOn` returned that shared mock with calls from earlier tests. The test now clears it, and the rule is in `CLAUDE.md`. |
| 2026-12-15 | T40 | Claude Code ran the full QA pass. **AI self-corrections (not human corrections):** (1) the README still contained statements Claude had written in earlier tasks that were no longer true ("Early development … features have not been built yet", "not yet used by a screen", a planned folder tree, and a claim that RTK Query refetches on reconnect, which contradicts decision D13); they were corrected. **Note added in T44:** the refetch-on-reconnect claim was corrected in one place only; the same claim in Key decision 2 remained until T43 ([correction 4](#correction-4--documentation-contradicting-a-design-decision-t40--t43)). (2) While writing the manual QA checklist, Claude checked the card's screen-reader label in the code and found that its own T39 README text wrongly said the summary is included; it was corrected. The developer then ran the phone checklist and reported (in the T41 prompt) that it behaved as expected. Per-item results were not recorded. |
| 2026-12-15 | T41 | Claude Code created the Orbitly icon, adaptive-icon layers, splash and Login brand mark with a dependency-free generator script, and updated `app.json`. The Expo docs don't say how the splash image is sized on Android 12+, so Claude checked the installed `expo-splash-screen` plugin source rather than relying on memory. The artwork is sized to stay inside the visible 192 dp circle, and the tagline was dropped because it would have been unreadable. **AI self-correction (not a human correction):** Claude's Login change (`require('@/assets/images/brand-mark.png')`) broke 26 router tests: tsconfig resolves `@/assets/*`, but Jest's alias mapping sent it into `src/`. Claude added the matching Jest mapping instead of switching to a relative path, and recorded the rule in `CLAUDE.md`. Claude has not seen the installed icon or the native splash; that check is deferred to T45. |
| 2026-12-15 | T42 | Claude Code implemented the bonus option chosen by the user: Reanimated feedback on the favourite heart (pop on add, dip on remove) and a press-scale on discovery cards, both respecting the system reduce-motion setting. **AI self-corrections (not human corrections):** (1) Claude first wrote shared values with the familiar `scale.value = …`. The project's React Compiler lint rule rejected it as mutating a hook result, so Claude switched to Reanimated 4's `set()`/`get()`, which exist for this case, and recorded the rule in `CLAUDE.md`. (2) Claude's first animation tests passed in Jest but failed `tsc`, because Reanimated's published types describe `getAnimatedStyle` as a no-argument web stub. The cast is now in one documented test helper. Claude also found that Reanimated couldn't be imported under Jest at all, and added the documented resolver and setup without replacing the existing resolver. It checked a "worker failed to exit" warning against a baseline with T42 reverted instead of dismissing it. The animations were not seen on a phone. |
| 2026-12-15 | T43 | Claude Code restructured the README against the current code and prepared a screenshot capture guide. Screenshots must be real phone captures, so none were generated. **Corrections of earlier AI-written documentation:** the README still said Reanimated was unused by app code, implied the Maestro flow had been run (it has not), contradicted decision D13 by crediting RTK Query with refetch-on-reconnect ([correction 4](#correction-4--documentation-contradicting-a-design-decision-t40--t43)), and showed old test counts. **AI self-corrections (not human corrections):** (1) two of Claude's new sentences were inexact: they said an unknown → online change never triggers a refresh (offline → unknown → online does), and that auth mutations aren't tracked in state (only their arguments aren't stored). Claude fixed both after re-checking `CLAUDE.md` and the code. (2) Claude's first background coverage run reported "exit 0" only because a trailing `echo` succeeded. Reading the output showed 12 failed suites (environmental timeouts and Windows file-system errors), so Claude re-ran with Jest's real exit code before recording any numbers. |
| 2026-12-15 | T44 | Claude Code finalised this document. It re-checked each correction against the code, tests, plan and Git history before including it. That re-check found that the T40 log entry overstated a fix ([correction 4](#correction-4--documentation-contradicting-a-design-decision-t40--t43)). The entry was annotated, not rewritten. |
| 2026-12-16 | T45 | Claude Code configured EAS (`eas.json` preview APK profile), linked the project and submitted the Android build. Every account step was the developer's: their interactive Expo login, and their explicit approval of the package ID `com.hansanauom.orbitly`, the owning account, the project creation and EAS-managed keystore generation. **AI self-corrections (not human corrections):** (1) Claude's first `npx eas-cli` call was wrapped in a short `timeout`, which cut off the download and left a truncated file in the npx cache, so every later command failed with a JSON-like `SyntaxError`. Claude traced it with debug logs to `semver/internal/re.js` and deleted only that cache folder. (2) `eas init` also wrote a router default into `app.json`. Claude checked the `expo-router` plugin source, confirmed it was the plugin's own default, and removed the duplicate. **Developer verification:** the APK was installed on the developer's Android phone. Installing through the build page's link failed, but a PC download copied to the phone worked. The developer reported every smoke test (launch, auth, main features, offline, persistence) as PASS. The AI did not see the device. |
