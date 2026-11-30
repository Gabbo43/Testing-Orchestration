# Coding + testing workflow (driven from Jira)

<!--
  TEMPLATE: copy this file to the root of the repo Claude Code will build in,
  then adapt it. Everything below works as-is for any project; the
  "Project notes" section is where you add what is specific to yours.
  Claude Code reads this file automatically at the start of every session.
-->

This repo is the **build target** for the ai-dev-orchestra pipeline.
Requirements arrive as Jira tickets (Epics, Stories and NFR Tasks, labelled
`ai-drafted`), each with acceptance criteria written as Given / When / Then.
Read tickets through the Atlassian MCP server. Do not ask the user to paste
ticket text if MCP access is available.

## Project notes (edit this section for your project)

<!-- Replace the examples below with facts about YOUR project, then delete
     this comment. Keep it short: only what Claude can't learn from the code. -->

- **What this product is:** one or two sentences, e.g. "A booking system for
  small clinics. Doctors, patients and admins each have their own dashboard."
- **Tech stack:** e.g. "React + TypeScript frontend, Python/FastAPI backend,
  PostgreSQL."
- **How to run it:** e.g. "`docker compose up -d --build`, app on
  http://localhost:5173."
- **How to run the tests:** e.g. "`npm test` for unit tests,
  `npm run test:e2e` for end-to-end tests."
- **Decisions to respect:** e.g. "All data stays on-premise, no external
  APIs", or "Structured data goes in PostgreSQL, free text in MongoDB."

As decisions are made while implementing tickets, add them here so future
sessions follow them too.

## When asked to implement a ticket (e.g. "implement PROJ-12")

Follow these three stages **in order**. Do not skip ahead: implementation code
must not be written until Stage 2's plan has been explicitly approved by the
human.

### Stage 1: Brainstorming (understand, don't build)

1. **Fetch** the ticket through the Atlassian MCP. If it is not connected, ask
   the user to run
   `claude mcp add --transport http atlassian https://mcp.atlassian.com/v1/mcp/authv2`
   and then `/mcp` inside a Claude Code session in this repo. Read the
   ticket's summary, description, acceptance criteria, and any linked Epic or
   NFR tickets for context.
2. **Explain back** in plain English what you understood: the goal, the
   acceptance criteria, and how it fits the linked Epic and NFRs. This is a
   comprehension check, not a summary for its own sake.
3. **Ask.** If anything is ambiguous, underspecified, or the acceptance
   criteria can't be satisfied as written, stop and ask the user directly. Do
   not guess silently. Wait for the user's answer (or explicit go-ahead)
   before moving to Stage 2.

### Stage 2: Planning (produce a reviewable plan, no code yet)

1. Enter Plan Mode before doing any code-adjacent exploration.
2. Draft a plan covering: the acceptance criteria restated as a checklist,
   the files and modules affected, the implementation approach, and the test
   strategy (unit, functional, e2e, as applicable per Stage 3).
3. **Save the plan** to `outputs/<TICKET-KEY>.plan.md` (e.g.
   `outputs/PROJ-12.plan.md`) so the user can read and edit it directly, not
   just approve it in chat. Keep `outputs/` git-ignored.
4. Present the plan for approval. The user may approve it, edit
   `outputs/<TICKET-KEY>.plan.md` directly, or ask for changes. Re-plan and
   re-save until approved.
5. Do not proceed to Stage 3 until the plan is approved.

### Stage 3: Implementation (build exactly what was planned)

1. **Implement** the change by following `outputs/<TICKET-KEY>.plan.md`, not
   a fresh reading of the ticket. Stick to this repo's existing conventions:
   don't introduce new patterns or libraries the codebase doesn't already use
   unless the ticket calls for it. If reality diverges from the plan (a
   planned file doesn't exist, an approach turns out unworkable), stop,
   update the plan file, and confirm with the user rather than silently
   deviating.
2. **Test.** Write tests appropriate to the change:
   - **Unit tests** for new or changed logic in isolation.
   - **Functional / integration tests** for behaviour that crosses module or
     API boundaries.
   - **E2E tests** when the ticket touches a user-facing flow.
   Use the test framework this repo already has configured (check
   `package.json`, `pyproject.toml` or equivalent) rather than assuming one.
3. **Verify.** Run the full test suite locally. Do not mark the ticket done
   or open a PR with failing tests. If something can't be verified locally
   (e.g. it needs infrastructure you don't have), say so explicitly instead
   of claiming success.
4. **Ship.** Open a Pull Request. Never push directly to the main/default
   branch. The PR description must reference the Jira ticket key (e.g.
   `PROJ-12`) so it is traceable.
5. **Update Jira.** Move the ticket to "In Review" (or this project's
   equivalent status) and add a comment linking the PR. Leave the final merge
   decision, and moving the ticket to Done, to the human reviewer.

## No shortcuts for small tickets

- These three stages apply to every ticket, however small. A colour change
  still gets a brainstorm, an approved plan, and tests.
- Every ticket gets at least one new or updated test that proves its
  acceptance criteria. For a visual change, use a component test or an
  end-to-end check of the rendered style.

## Human checkpoints (do not bypass)

- Ambiguous acceptance criteria → ask, don't assume (Stage 1).
- Unapproved plan → do not write implementation code (Stage 2 must complete
  first).
- Failing tests → fix or report, don't paper over.
- Merge to main → always a human action, never automatic.
