# Coding + testing workflow (driven from Jira)

This repo is the **build target** for the ai-dev-orchestra pipeline. Requirements
arrive here as Jira tickets (Epics / Stories / NFR Tasks, labelled `ai-drafted`).
You read them via the Atlassian MCP server — do not ask the user to paste ticket
text manually if MCP access is available.

## When asked to implement a ticket (e.g. "implement PROJ-12")

1. **Fetch** the ticket via the Atlassian MCP (`/mcp` must be connected — see this
   project's main README, Setup step 4). Read its summary, description, acceptance
   criteria, and any linked Epic/NFR tickets for context.
2. **Plan.** Before writing code, restate the acceptance criteria as a short
   checklist and identify which files/modules are affected. If the ticket is
   ambiguous or the acceptance criteria can't be satisfied as written, stop and
   ask the user — do not guess silently on unclear requirements.
3. **Implement** the change, following this repo's existing conventions (don't
   introduce new patterns/libraries the codebase doesn't already use unless the
   ticket calls for it).
4. **Test.** Write tests appropriate to the change:
   - **Unit tests** for new/changed logic in isolation.
   - **Functional/integration tests** for behavior that crosses module/API
     boundaries.
   - **E2E tests** when the ticket touches a user-facing flow.
   Use whatever test framework/runner this repo already has configured — check
   `package.json` (or equivalent) rather than assuming one.
5. **Verify.** Run the full test suite locally. Do not mark the ticket done or
   open a PR with failing tests. If something can't be verified locally (e.g.
   requires infra you don't have), say so explicitly instead of claiming success.
6. **Ship.** Open a Pull Request — never push directly to the main/default
   branch. The PR description should reference the Jira ticket key (e.g.
   `PROJ-12`) so it's traceable.
7. **Update Jira.** Move the ticket to "In Review" (or this project's equivalent
   status) and add a comment linking the PR. Leave the final merge decision to
   the human reviewer.

## Human checkpoints (do not bypass)

- Ambiguous acceptance criteria → ask, don't assume.
- Failing tests → fix or report, don't paper over.
- Merge to main → always a human action, never automatic.
