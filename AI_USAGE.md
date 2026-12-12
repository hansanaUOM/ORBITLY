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
| — | — | — | *No corrections recorded yet.* | — | — |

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
