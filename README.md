# ai-dev-orchestra

A **connected** multi-model engineering pipeline. Three AI models hand work to each
other automatically instead of you copy-pasting between browser tabs.

```
Gemini   ──drafts requirements──▶  Jira  ──reads tickets──▶  Claude Code
(Google)                        (shared bus)                 (builds + tests)
                                   ▲   ▲
                    Gemini ────────┘   └──────── you (review gate)
             (diagrams / images / research)
```

> **Note on the diagram:** this pipeline was originally designed with ChatGPT
> drafting requirements. In practice it now runs on **Gemini** for that phase
> — see [Why we switched Phase 1 from ChatGPT to Gemini](#why-we-switched-phase-1-from-chatgpt-to-gemini)
> below. `src/lib/openai.mjs` still exists and Phase 1 can be pointed back at
> it if you ever have a funded OpenAI account — nothing about the pipeline's
> shape changes, only which `.mjs` file `requirements.mjs` calls.

## The one idea you need: everything talks through Jira

The trick to connecting different AIs is **not** to make them chat to each other
directly — it's to give them **one shared place to read and write**. Here that
place is **Jira**. This is called a *shared bus* or *shared state*.

- **Gemini** writes requirements **into** Jira (as tickets).
- **Claude Code** reads tickets **out of** Jira, writes code + tests, updates status.
- **Gemini** (separately) reads a ticket, makes a diagram/image, attaches it **back onto** Jira.

Nobody needs to be in the same window. The tickets are the hand-off. That is
"orchestration": a defined flow of work between specialists, with a shared record.

## Where the human (you) sits in the loop

There are two deliberate checkpoints so the automation never runs away:

1. **After Gemini drafts the backlog** → you read `outputs/backlog-<brief>.review.md`,
   edit `outputs/backlog-<brief>.json` if you disagree, *then* push to Jira. (You approve,
   one command creates the tickets.)
2. **Before Claude Code ships code** → it opens a Pull Request for you to
   approve, rather than pushing to main (see `templates/CLAUDE.md`).

---

## Why we switched Phase 1 from ChatGPT to Gemini

The pipeline calls the **OpenAI API** directly for Phase 1 (it needs structured
JSON output, not a chat transcript). A **ChatGPT Plus/free subscription does
not grant API access or API credits** — those are billed completely separately,
and a brand-new OpenAI API account gets no meaningful free quota. If you don't
want to attach a card to OpenAI billing, the API calls simply fail with a quota
error (`429`), which is exactly what happened here.

**Gemini's API is different**: Google AI Studio hands out a genuine free tier
(rate-limited requests/day, no card required) for models like
`gemini-3.5-flash`. So the fix wasn't "pay OpenAI" — it was "point the same
JSON-drafting call at a provider whose free tier actually works." `requirements.mjs`
now calls `geminiJSON()` instead of `chatJSON()`; everything else in the
pipeline (the review gate, the backlog schema, the push-to-Jira step) is
unchanged.

## What to do if you only have free plans (ChatGPT, Gemini, Claude)

This is the realistic starting point for most solo engineers, so here's the
concrete guidance per model:

- **ChatGPT (free/Plus web app):** not usable by this pipeline at all — the
  free/Plus *subscription* has nothing to do with *API* billing. Don't bother
  setting `OPENAI_API_KEY` unless you separately fund API usage at
  platform.openai.com/billing. If you don't, just leave it unused and run
  Phase 1 on Gemini (the default in this repo already).
- **Gemini (free):** this is the one that actually works for free. Get a key
  from https://aistudio.google.com/apikey, put it in `GEMINI_API_KEY`, and set
  `GEMINI_MODEL` to whatever your account can reach (this project uses
  `gemini-3.5-flash`). Gemini covers both **Phase 1 (requirements)** and
  **Phase 3 (visuals)** in this setup — one free-tier key does both jobs.
- **Claude (for Claude Code, Phase 2):** there's no free tier for the coding
  agent itself — Claude Code needs a Claude subscription (Pro/Max) or Anthropic
  API credits. This is the one piece of the pipeline you're realistically
  paying for. The payoff of the other two being free/cheap is that you don't
  need to size that Claude plan for *also* doing brainstorming, requirements
  drafting, and image generation inside it — see
  [Advantages for an engineer](#advantages-for-an-engineer-working-solo) below.

Net effect: **$0 for requirements + visuals (Gemini), and your existing Claude
Code plan only has to cover coding + testing** — the one job Claude is actually
priced for.

---

## How the pieces actually talk to Jira (two different mechanisms)

This trips people up because it looks like one integration but is actually
**two completely separate ones** with different credentials and different
protocols:

### 1. Gemini ↔ Jira — Gemini has *no* direct Jira access

Gemini is only ever called as a **text/JSON/image generation API**
(`src/lib/gemini.mjs`: `geminiText`, `geminiJSON`, `geminiImage`). It has no
tool, plugin, or connector to Jira — it just returns text or an image back to
whichever Node script called it.

The actual Jira writes are done by **plain REST API v2 calls** (`src/lib/jira.mjs`),
using **Basic Auth** with `JIRA_EMAIL` + `JIRA_API_TOKEN` from `.env`. The flow
is: `requirements.mjs` calls Gemini → gets JSON back → **you review it** →
`push-to-jira.mjs` calls `jira.mjs`'s `createIssue()` to write it into Jira.
Similarly, `gemini-visual.mjs` calls Gemini to generate a diagram/image, then
calls `jira.mjs`'s `addAttachment()`/`addComment()` to attach it. **Gemini
never touches the Jira API — the orchestration script is always the
middleman.**

### 2. Claude Code ↔ Jira — a live, OAuth-based MCP connection

Claude Code talks to Jira through the **Atlassian MCP server**
(`https://mcp.atlassian.com/v1/mcp/authv2`, wired up in `.mcp.json`),
authenticated via **OAuth** (you log in once via `/mcp` inside a Claude Code
session — no API token involved). Once connected, Claude Code gets a set of
live tools it can call mid-conversation: `getJiraIssue`, `createJiraIssue`,
`editJiraIssue`, `transitionJiraIssue`, `addCommentToJiraIssue`,
`searchJiraIssuesUsingJql`, and more.

This is fundamentally different from the script-based path above: it's
**interactive and two-way** (Claude reads a ticket, plans, codes, tests, opens
a PR, then transitions the ticket to "In Review" and comments the PR link —
all in the same session) rather than a one-shot scripted write. It's also
**per-project**: Claude Code needs `.mcp.json` (or `claude mcp add`) and an
authorized `/mcp` session in *whichever repo root it's opened in* — see the
two setups below.

|                     | Gemini → Jira                          | Claude Code ↔ Jira                         |
|---------------------|-----------------------------------------|---------------------------------------------|
| Who calls Jira      | `src/lib/jira.mjs` (a Node script)      | Claude Code itself, via MCP tools           |
| Auth                | API token, Basic Auth (`.env`)          | OAuth (`/mcp`, browser login)                |
| Direction            | One-shot writes (create issue, attach)  | Live read + write during a coding session   |
| Gemini's role        | Generates content *before* the write    | N/A — Claude never calls Gemini              |

---

## Setup (one time, ~15 min)

First decide your folder layout — it changes exactly one thing (where
`templates/CLAUDE.md` and `.mcp.json` need to live for Phase 2). Both options
are documented in full below:

- **[Option A — same folder](#option-a-orchestrator-and-project-in-the-same-folder)**: orchestrator + your product code live in one repo.
- **[Option B — two folders](#option-b-orchestrator-and-project-in-two-separate-folders)**: orchestrator lives in its own repo, your product lives in a completely separate repo (this repo does this now — see below).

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
- **OpenAI key** → https://platform.openai.com/api-keys (optional — only
  needed if you've funded OpenAI API billing; see the free-plans section above)
- **Gemini key** → https://aistudio.google.com/apikey (this is the one that
  matters if you're on free plans)
- **Jira**: your site URL, your email, and an **API token** from
  https://id.atlassian.com/manage-profile/security/api-tokens
- **`JIRA_PROJECT_KEY`** → the short code of the Jira project to create tickets in (e.g. `PROJ`).

### 3. Verify everything is reachable
```bash
npm run check
```
You want green ✓ lines for Gemini and Jira (OpenAI is optional — it's fine if
that one shows unconfigured/skipped when you're on a free ChatGPT plan).

### 4. Connect Claude Code to Jira (for the coding phase)
This project already ships an `.mcp.json` pointing at Atlassian's official MCP server.
From **the repo root where you'll run Claude Code for coding** (which one that
is depends on your folder layout — see below):
```bash
claude mcp add --transport http atlassian https://mcp.atlassian.com/v1/mcp/authv2
# then inside a Claude Code session:
/mcp        # opens a browser to log into Jira (OAuth)
```

### 5. Wire up the coding workflow
Copy `templates/CLAUDE.md` into the root of **the repo Claude Code will build
in**. It tells Claude Code how to pull a ticket from Jira, plan the change,
implement it, write unit/functional/e2e tests, open a PR, and update the
ticket status. No third-party framework required — Claude Code + the
Atlassian MCP server already does this natively.

> We looked at GSD ("get-shit-done") for this step and skipped it: the
> original project's creator ran a `$GSD` meme-coin rug-pull and abandoned it,
> and while a community fork (`open-gsd/gsd-core`) exists, there's nothing it
> gives you here that Claude Code doesn't already do on its own once it has
> Jira access. See [why this beats a framework like GSD](#why-this-beats-an-all-in-one-framework-like-gsd) below.

---

## Option A: orchestrator and project in the same folder

The pipeline tooling (`src/`, `config/`, `templates/`, this `README.md`)
lives at the root, and the actual product code lives under `app/` as a
subfolder — one repo, one git history.

> **This repo actually started out this way** (product code lived under
> `app/` here), and was later split into Option B once the product outgrew
> sharing a repo with the pipeline tooling — see the callout in Option B
> below for how that migration works if you ever need to do the same.

**Setup specifics for this layout:**
1. Do Setup steps 0–3 as normal, from the repo root.
2. Steps 4–5 happen **in the same root**, not a different folder: `.mcp.json`
   already lives at the repo root (no copying needed), and `CLAUDE.md` at the
   repo root doubles as your `templates/CLAUDE.md` copy — just make sure it
   explicitly documents where the product code lives (e.g. a "Product code
   location" section pointing at `app/`), so Claude Code never mixes up
   pipeline tooling with product code. (This repo has no root `CLAUDE.md` of
   its own — it's since moved to Option B, where that file belongs in the
   product repo instead — see below.)
3. Open Claude Code at the repo root for **everything** — running
   `npm run requirements`, and asking Claude to implement a ticket that lives
   under `app/`. One `/mcp` login covers both.

**When to pick this:** solo projects, prototypes, or anything where you don't
mind the pipeline scripts and product code sharing one git history. Simplest
to set up — nothing to keep in sync across folders.

**Trade-off:** if you ever want to open-source or hand off just the product
(not the orchestration tooling), you'll need to extract `app/` into its own
repo later.

## Option B: orchestrator and project in two separate folders

Here the orchestrator and your actual product are **two independent repos** —
e.g. `~/code/ai-dev-orchestra/` and `~/code/my-product/`.

> **This repo is a live example of this layout.** Its product code used to
> live under `app/` (Option A above); it was later extracted into its own
> sibling repo with full commit history preserved, via:
> ```bash
> git subtree split --prefix=app -b app-history
> ```
> `app-history` is then a standalone branch containing only the commits that
> touched `app/`, rewritten so `app/xyz` becomes just `xyz` at the new repo's
> root — clone/pull that branch into a fresh folder, and the original repo's
> own history is untouched (nothing is lost on either side). The original
> repo's `app/` folder is then removed (`git rm -r app`) since it's now
> redundant, and the new repo gets its own `.mcp.json` + adapted `CLAUDE.md`
> per the setup steps below.

**Setup specifics for this layout:**
1. Do Setup steps 0–3 **inside the orchestrator folder only** — that's the
   only place that needs `.env` (Gemini/OpenAI/Jira keys), `npm install`, and
   `npm run check`.
2. Copy `templates/CLAUDE.md` from the orchestrator into the **product repo's
   root** (Setup step 5) — this is the file that teaches Claude Code the
   ticket → plan → code → test → PR → Jira-status workflow, and it needs to
   live wherever Claude Code is actually rooted for coding, not in the
   orchestrator.
3. Set up the Atlassian MCP connection (Setup step 4) **in the product repo
   too** — MCP server config is per-project-root in Claude Code, so
   `claude mcp add ...` and `/mcp` need to be run again from the product
   repo, even though you already did it once in the orchestrator (if you ever
   use Claude Code there too). The product repo needs its own `.mcp.json` (you
   can copy this repo's `.mcp.json` over — it just points at Atlassian's
   public MCP URL, nothing project-specific in it).
4. Day to day: run `npm run requirements` / `npm run push` / `npm run visual`
   from the **orchestrator** folder; open Claude Code in the **product**
   folder for all coding work.

**When to pick this:** the product is a real, standalone thing — something
you'll deploy, open source, or hand to another engineer who shouldn't need to
know or care that an AI pipeline drafted its backlog. The product repo stays
completely clean of pipeline tooling; the orchestrator becomes a reusable tool
you can point at *any* product repo by changing `JIRA_PROJECT_KEY` and
re-copying `CLAUDE.md`.

**Trade-off:** two folders to `cd` between, two `.mcp.json`/`/mcp`
authorizations to keep alive (though only the orchestrator needs API keys —
the product repo's `.env`, if any, is your product's own config, unrelated to
this pipeline).

---

## Run the pipeline

### Phase 1 — Requirements (Gemini)
```bash
npm run requirements -- inputs/example-brief.md
```
Reads the brief, drafts an INVEST backlog, writes `outputs/backlog-example-brief.json` +
`outputs/backlog-example-brief.review.md` (named after the brief file, so drafting
requirements from multiple briefs never overwrites an earlier draft).
**Open the review file and edit the JSON.**

### Phase 1.5 — Push to Jira (automated ticket entry)
```bash
npm run push -- example-brief --dry-run     # preview what would be created
npm run push -- example-brief               # actually create the tickets
npm run push                                # no name given -> uses the most recently drafted backlog
```

Or do Phase 1 + 1.5 in one go:
```bash
npm run orchestrate -- inputs/example-brief.md          # stops at the review gate
npm run orchestrate -- inputs/example-brief.md --auto    # skips the gate, pushes straight to Jira
```

### Phase 2 — Coding + Testing (Claude Code)
Open Claude Code **in the repo where the product code lives** (Option A: this
folder's `app/`; Option B: your separate product repo — either way, make sure
`templates/CLAUDE.md` has been copied there, see Setup step 5) and say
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

> **`image` needs Gemini billing enabled — `diagram` does not.** Gemini's free
> tier grants **zero** quota for image-generation models (`GEMINI_IMAGE_MODEL`);
> calling `npm run visual -- <KEY> image` on a free-tier API key fails with a
> `429 RESOURCE_EXHAUSTED` / `limit: 0` error, no retry will fix it. `diagram`
> uses a plain text model (same one Phase 1 uses) and works fine on the free
> tier. To actually get images this way, enable billing for your API key's
> project at https://aistudio.google.com/apikey (usage-priced, typically
> fractions of a cent per image). If you'd rather not enable billing, skip
> `image` and source illustrations/logos elsewhere instead — e.g. free,
> permissively-licensed illustration sets (unDraw, Storyset) for artwork, or
> have Claude Code build a simple geometric/text-based logo — and hand the
> asset to Claude Code directly when it implements the relevant ticket.

---

## What Gemini is actually good for (beyond images/diagrams)

Worth using for more than pictures:

- **Huge context window (1M–2M tokens).** It can swallow an *entire* codebase, a
  year of meeting transcripts, or a full regulatory PDF set in a single prompt.
  Great for "read all of this and tell me what the requirements really are" — a
  strong fit for **Phase 1**.
- **Native multimodal.** Text, images, audio, and up to ~3 hours of **video** in one
  prompt. It can read a screen recording of a bug, a Figma export, or an
  architecture photo — not just generate images.
- **Google Search grounding (via Gemini CLI).** It can query the live web mid-task
  for current API docs, library versions, or migration guides — useful when Claude
  needs an up-to-date fact during coding.
- **Deep Think reasoning mode.** Multiple parallel reasoning streams for hard
  math/logic/multi-step design problems.
- **Strong coding (~78% SWE-bench Verified).** Capable enough to act as a **second
  reviewer** of Claude's code, or a fallback coder.
- **Free-tier Gemini API/CLI** makes it cheap to use as the "requirements +
  research + diagrams" utility model across the whole pipeline — this is the
  free tier this project actually runs on. **Image generation is the one
  exception:** the free tier grants zero quota for Gemini's image models
  (see the callout in Phase 3 above), so it needs billing enabled to actually
  produce illustrations/logos — everything else in this list works free.

So the current mental model for this pipeline: **Gemini = requirements writer
*and* researcher/reviewer/diagrammer (illustrator too, if you enable image
billing), Claude = builder/tester.**

---

## Why this beats an all-in-one framework like GSD

Frameworks like GSD bundle "requirements → tickets → code" into slash commands
running *inside a single agent tool*. That's convenient until it isn't:

- **No single point of failure.** GSD's own history (a `$GSD` meme-coin
  rug-pull, project abandonment) is a real example of what happens when your
  whole workflow depends on one tool's continued existence. This pipeline is
  ~10 small Node scripts plus Jira as a plain shared bus — if any one model
  provider changes pricing or disappears, you swap one `.mjs` file (as this
  project already did, OpenAI → Gemini, without touching anything else).
- **No vendor lock-in.** Each piece only needs to speak "Jira" (a REST API and
  a ticket schema), not a proprietary protocol. Swap Gemini for another model,
  swap Claude Code for another coding agent — the rest of the pipeline doesn't
  notice.
- **Fully inspectable.** It's plain, readable JavaScript you can read start to
  finish in an afternoon, not an opaque framework with hidden prompts and
  behavior you have to reverse-engineer.
- **Human checkpoints are load-bearing, not bolted on.** The backlog-review
  gate and the PR-review gate are the two moments a human can catch a bad
  requirement or bad code before it goes further — a fully autonomous
  end-to-end framework tends to either skip these or make them harder to find.

## Advantages for an engineer working solo

- **Cheaper than sizing a Claude Max subscription for everything.** If you try
  to do requirements brainstorming, research, *and* image generation all
  inside Claude Code, you need a plan big enough to cover all of that
  token spend. Here, the free-tier Gemini key absorbs Phase 1 and Phase 3
  entirely, so your Claude budget only has to cover Phase 2 — the one job
  Claude is actually priced and built for. For a solo/side-project budget,
  that's the difference between needing a top-tier plan and getting by on a
  much smaller one.
- **No tab-switching.** Without this, "using three AIs" means: paste a brief
  into a ChatGPT/Gemini tab, copy the output into Jira's web UI ticket by
  ticket, open a third tab to paste the ticket into a coding assistant, then
  go back to Jira to manually click through status transitions and paste in a
  PR link. Here, `npm run requirements` + `npm run push` collapses the first
  two steps into two commands, and Claude Code's native Jira MCP access
  collapses the last two — it fetches the ticket, and writes status/PR-link
  comments back, without you ever manually re-typing a ticket description or
  clicking through Jira's UI.
- **Smaller, cleaner context for the expensive model.** Claude Code's context
  window is spent on ticket-sized, already-distilled requirements — not the
  entire messy back-and-forth of brainstorming a brief into a backlog. That
  back-and-forth happens in Gemini, which is both cheaper per token and has a
  much larger context window to absorb it in the first place.
- **Human control without hand-typing.** You still approve the backlog and
  approve every PR — but approving is reading and clicking, not manually
  re-transcribing information between tools.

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
- **A free ChatGPT/Plus plan gives you nothing here.** OpenAI API access is
  billed separately from ChatGPT subscriptions; this pipeline defaults to
  Gemini for exactly that reason (see above). `OPENAI_API_KEY` is optional.
- **Costs money.** Claude Code's coding phase is the one piece of this
  pipeline you should expect to pay for; Gemini's free tier covers the rest
  unless you exceed its daily limits.

## File map
```
.env.example          all your keys/config (copy to .env)
.mcp.json             connects Claude Code to Jira (Atlassian MCP)
config/pipeline.json  which model owns which phase; Jira issue-type names
templates/CLAUDE.md   copy into your product repo (or use the root CLAUDE.md if same-folder) — Claude Code's coding+testing workflow
inputs/               drop briefs / documents here
outputs/              drafted backlog + generated diagrams (git-ignored)
src/requirements.mjs  Phase 1  — Gemini: brief -> backlog
src/push-to-jira.mjs  Phase 1.5— create the tickets in Jira (plain REST API, not Gemini)
src/gemini-visual.mjs Phase 3  — Gemini: ticket -> diagram/image -> Jira
src/orchestrate.mjs   runs 1 (+1.5) for you
src/check.mjs         connectivity test for all three models + Jira
src/lib/gemini.mjs    Gemini API wrapper (text/JSON/image) — no Jira access
src/lib/jira.mjs      Jira REST API v2 client (API token) — used by the scripts, not by Gemini or Claude
```
No product code lives in this repo — it's paired with a separate sibling
repo (Option B above). If you're using Option A instead, your product code
would live in a subfolder here (e.g. `app/`) alongside the files above.
