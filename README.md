# ai-dev-orchestra

A **connected** multi-model engineering pipeline. Three AI models hand work to each
other automatically instead of you copy-pasting between browser tabs.

```
ChatGPT  ──drafts requirements──▶  Jira  ──reads tickets──▶  Claude Code
(OpenAI)                        (shared bus)                 (builds + tests)
                                   ▲   ▲
                    Gemini ────────┘   └──────── you (review gate)
             (diagrams / images / research)
```

## The one idea you need: everything talks through Jira

You said "if they're not connected, what's the point." Exactly. The trick to
connecting different AIs is **not** to make them chat to each other directly —
it's to give them **one shared place to read and write**. Here that place is
**Jira**. This is called a *shared bus* or *shared state*.

- **ChatGPT** writes requirements **into** Jira (as tickets).
- **Claude Code** reads tickets **out of** Jira, writes code + tests, updates status.
- **Gemini** reads a ticket, makes a diagram/image, attaches it **back onto** Jira.

Nobody needs to be in the same window. The tickets are the hand-off. That is
"orchestration": a defined flow of work between specialists, with a shared record.

## Where the human (you) sits in the loop

There are two deliberate checkpoints so the automation never runs away:

1. **After ChatGPT drafts the backlog** → you read `outputs/backlog.review.md`,
   edit `outputs/backlog.json` if you disagree, *then* push to Jira. (You asked to
   automate the "engineer types tickets into Jira" step — this is it: you approve,
   one command creates them.)
2. **Before Claude Code ships code** → it opens a Pull Request for you to
   approve, rather than pushing to main (see `templates/CLAUDE.md`).

---

## Setup (one time, ~15 min)

### 0. Prerequisites (you already have these)
Node 20+, npm. Plus a **Jira Cloud** site and the **Claude Code** CLI.

### 1. Install dependencies
```bash
cd "ai-dev-orchestra"
npm install
```

### 2. Add your keys
```bash
cp .env.example .env          # (Windows PowerShell: copy .env.example .env)
```
Fill in `.env`:
- **OpenAI key** → https://platform.openai.com/api-keys
- **Gemini key** → https://aistudio.google.com/apikey
- **Jira**: your site URL, your email, and an **API token** from
  https://id.atlassian.com/manage-profile/security/api-tokens
- **`JIRA_PROJECT_KEY`** → the short code of the Jira project to create tickets in (e.g. `PROJ`).

### 3. Verify everything is reachable
```bash
npm run check
```
You want three green ✓ lines (OpenAI, Gemini, Jira).

### 4. Connect Claude Code to Jira (for the coding phase)
This project already ships an `.mcp.json` pointing at Atlassian's official MCP server.
From a repo where you run Claude Code:
```bash
claude mcp add --transport http atlassian https://mcp.atlassian.com/v1/mcp/authv2
# then inside a Claude Code session:
/mcp        # opens a browser to log into Jira (OAuth)
```

### 5. Wire up the coding workflow
Copy `templates/CLAUDE.md` into the root of your **actual code repo** (the one
Claude Code will build in — not this folder). It tells Claude Code how to pull
a ticket from Jira, plan the change, implement it, write unit/functional/e2e
tests, open a PR, and update the ticket status. No third-party framework
required — Claude Code + the Atlassian MCP server already does this natively.

> We looked at GSD ("get-shit-done") for this step and skipped it: the
> original project's creator ran a `$GSD` meme-coin rug-pull and abandoned it,
> and while a community fork (`open-gsd/gsd-core`) exists, there's nothing it
> gives you here that Claude Code doesn't already do on its own once it has
> Jira access.

---

## Run the pipeline

### Phase 1 — Requirements (ChatGPT)
```bash
npm run requirements -- inputs/example-brief.md
```
Reads the brief, drafts an INVEST backlog, writes `outputs/backlog.json` +
`outputs/backlog.review.md`. **Open the review file and edit the JSON.**

### Phase 1.5 — Push to Jira (automated ticket entry)
```bash
npm run push -- --dry-run     # preview what would be created
npm run push                  # actually create the tickets
```

Or do Phase 1 + 1.5 in one go:
```bash
npm run orchestrate -- inputs/example-brief.md          # stops at the review gate
npm run orchestrate -- inputs/example-brief.md --auto    # skips the gate, pushes straight to Jira
```

### Phase 2 — Coding + Testing (Claude Code)
Open Claude Code **in your actual code repo** (not this folder, and make sure
`templates/CLAUDE.md` has been copied there — see Setup step 5) and say
something like:
> "Read the open tickets in Jira project PROJ and implement `PROJ-12`.
> Write unit, functional, and e2e tests. Open a PR and set the ticket to In Review."

Claude reads the ticket through the Atlassian MCP, works through the
Discuss → Plan → Implement → Test → Verify loop defined in `CLAUDE.md`, opens
a PR, and writes status back to Jira. This step is **interactive on purpose**.

### Phase 3 — Diagrams / images (Gemini)
```bash
npm run visual -- PROJ-12 diagram    # Mermaid architecture/sequence diagram
npm run visual -- PROJ-12 image      # generated illustration
```
The result is attached back onto the Jira ticket.

---

## What Gemini is actually good for (beyond images/diagrams)

You asked what else Gemini brings. Quite a lot — it's worth using for more than pictures:

- **Huge context window (1M–2M tokens).** It can swallow an *entire* codebase, a
  year of meeting transcripts, or a full regulatory PDF set in a single prompt.
  Great for "read all of this and tell me what the requirements really are" — a
  strong helper in **Phase 1** alongside ChatGPT.
- **Native multimodal.** Text, images, audio, and up to ~3 hours of **video** in one
  prompt. It can read a screen recording of a bug, a Figma export, or an
  architecture photo — not just generate images.
- **Google Search grounding (via Gemini CLI).** It can query the live web mid-task
  for current API docs, library versions, or migration guides — useful when Claude
  needs an up-to-date fact during coding.
- **Deep Think reasoning mode.** Multiple parallel reasoning streams for hard
  math/logic/multi-step design problems.
- **Strong coding (~78% SWE-bench Verified).** Capable enough to act as a **second
  reviewer** of Claude's code, or a fallback coder — which is exactly how the
  multi-model orchestrators (myclaude, AI-Agents-Orchestrator) use it.
- **Free-tier Gemini CLI** (1,000 requests/day) makes it cheap to use as the
  "research + review + visuals" utility model across the whole pipeline.

So a good mental model: **ChatGPT = requirements writer, Claude = builder/tester,
Gemini = the multimodal researcher/reviewer/illustrator that supports both.**

---

## Honest limitations (read this)

- **Claude's coding phase is not a fire-and-forget script.** It's an agent you
  supervise. Full "no human at all" coding is not reliable yet — the PR gate is a
  feature, not a missing piece.
- **Epic ↔ Story linking** is done with labels here (portable across all Jira
  project types). Native parent/epic links differ between team-managed and
  company-managed projects; wire that up once you know your project type.
- **Model IDs change.** `OPENAI_MODEL` / `GEMINI_MODEL` in `.env` are yours to set
  to whatever your accounts can access.
- **Costs money.** Every run calls paid APIs (except Gemini's free CLI tier).

## File map
```
.env.example          all your keys/config (copy to .env)
.mcp.json             connects Claude Code to Jira (Atlassian MCP)
config/pipeline.json  which model owns which phase; Jira issue-type names
templates/CLAUDE.md   copy into your actual code repo — Claude Code's coding+testing workflow
inputs/               drop briefs / documents here
outputs/              drafted backlog + generated diagrams (git-ignored)
src/requirements.mjs  Phase 1  — ChatGPT: brief -> backlog
src/push-to-jira.mjs  Phase 1.5— create the tickets in Jira
src/gemini-visual.mjs Phase 3  — Gemini: ticket -> diagram/image -> Jira
src/orchestrate.mjs   runs 1 (+1.5) for you
src/check.mjs         connectivity test for all three models + Jira
```
