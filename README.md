# ai-dev-orchestra

An AI orchestration pipeline that takes a project from a plain requirements
document to tested code, with a human in control at every step.

- **Gemini** reads your requirements document and drafts a backlog: epics,
  user stories and non-functional requirements, each with acceptance criteria.
- **Jira** stores that backlog as tickets. It is the one place every tool
  reads from and writes to.
- **Claude Code** picks up a ticket, asks about anything unclear, writes a
  plan, then writes the code and the tests, and opens a pull request.
- **You** approve the backlog before it goes into Jira, approve the plan
  before any code is written, and review the pull request before it is
  merged.

```
 requirements.md ──▶ Gemini ──▶ backlog draft ──▶ YOU review ──▶ Jira tickets
                                                                      │
                     YOU review the PR ◀── code + tests + PR ◀── Claude Code
```

This repo contains the **pipeline only**. The product you build lives in its
own repo. For a complete example of a product built entirely with this
pipeline, see
[Testing-Orchestration-Application](https://github.com/Gabbo43/Testing-Orchestration-Application).

---

## Why it works this way

**The hard part of software is not the code. It is the gap between what the
customer means and what gets built.** Every vague requirement gets filled
with someone's assumption. This pipeline attacks that gap in three ways:

1. **Acceptance criteria on every ticket.** Each story carries 2 to 5
   criteria in **Given / When / Then** form. Those criteria define "done",
   and they turn directly into tests: *Given* is the setup, *When* is the
   action, *Then* is the expected result.
2. **Questions before code.** Gemini lists open questions next to the
   backlog, and Claude Code must ask about anything ambiguous before it
   plans. Ambiguity gets resolved as a question, not discovered as a bug.
3. **Jira as the shared record.** The AIs never talk to each other directly.
   Everything goes through Jira tickets, so every piece of code can be traced
   back to the ticket and criterion it came from.

---

## How the pieces connect

There are **two separate connections to Jira**, with different credentials:

|                    | Gemini side (this repo's scripts)              | Claude Code side                                   |
|--------------------|------------------------------------------------|----------------------------------------------------|
| Who talks to Jira  | The Node scripts in `src/` (Gemini never does) | Claude Code itself, through the Atlassian MCP server |
| How                | Jira REST API v2                               | MCP (Model Context Protocol)                       |
| Login              | API token in `.env` (Basic Auth)               | OAuth, a one-time browser login via `/mcp`         |
| What it does       | Creates tickets, attaches diagrams             | Reads tickets, moves them to In Review, comments the PR link |

Gemini is only ever used as a text/JSON generator. The scripts call it, get
the result back, and then the scripts write to Jira.

---

## Setup (one time, about 15 minutes)

### 1. Prerequisites
- **Node.js 20.6 or newer** and npm
- A **Jira Cloud** site with a project to put tickets in
- A **Gemini API key** (free at https://aistudio.google.com/apikey)
- **Claude Code** (needs a Claude subscription or Anthropic API credits)

### 2. Install
```bash
git clone https://github.com/Gabbo43/Testing-Orchestration.git ai-dev-orchestra
cd ai-dev-orchestra
npm install
```

### 3. Add your keys
```bash
cp .env.example .env        # Windows PowerShell: copy .env.example .env
```
Open `.env` and fill in:
- `GEMINI_API_KEY`: your Gemini key
- `JIRA_BASE_URL`, `JIRA_EMAIL`: your Jira site and login email
- `JIRA_API_TOKEN`: create one at
  https://id.atlassian.com/manage-profile/security/api-tokens
- `JIRA_PROJECT_KEY`: the short code of your Jira project (e.g. `PROJ`)

`.env` is git-ignored. Never commit it.

### 4. Check the connections
```bash
npm run check
```
You should see a green ✓ for Gemini and for Jira.

### 5. Prepare the repo you will build in
In **your product repo** (the code Claude Code will write):

1. Copy `templates/CLAUDE.md` to the repo root and fill in its
   **Project notes** section (see [Customising CLAUDE.md](#customising-claudemd)).
2. Copy `.mcp.json` to the repo root. It only points Claude Code at
   Atlassian's MCP server; it contains no secrets.
3. Open Claude Code in that repo and connect it to Jira:
   ```bash
   claude mcp add --transport http atlassian https://mcp.atlassian.com/v1/mcp/authv2
   ```
   Then, inside the Claude Code session, run `/mcp` and log in to Jira in
   the browser window that opens.

> **One folder instead of two?** You can also keep the product in a
> subfolder of this repo (e.g. `app/`). Then do step 5 here instead, and add
> a line to the Project notes saying the product code lives in `app/`.

---

## Using it

### Step 1: Requirements (Gemini)
Put your requirements document in `inputs/` (Markdown works best), then:
```bash
npm run requirements -- inputs/example-brief.md
```
This writes two files to `outputs/`:
- `backlog-example-brief.review.md`: a readable version for you to review
- `backlog-example-brief.json`: the data that will be pushed to Jira

**Review checkpoint:** read the review file, check the open questions, and
edit the JSON if anything is wrong.

### Step 2: Push to Jira
```bash
npm run push -- example-brief --dry-run   # preview, creates nothing
npm run push -- example-brief             # create the tickets
```
Steps 1 and 2 together: `npm run orchestrate -- inputs/example-brief.md`
stops at the review checkpoint for you. Adding `--auto` skips the review and
pushes straight to Jira, so use it only for experiments.

### Step 3: Code and tests (Claude Code)
Open Claude Code in your product repo and ask:
> Implement PROJ-12.

Following `CLAUDE.md`, Claude Code then works in three stages:
1. **Brainstorm:** reads the ticket from Jira, explains what it understood,
   and asks you about anything unclear.
2. **Plan:** writes a plan to `outputs/PROJ-12.plan.md`. You read it, edit it
   or approve it. No code is written before you approve.
3. **Implement and test:** writes the code and at least one test per
   acceptance criterion, runs the full test suite, opens a pull request, and
   moves the ticket to **In Review** with a link to the PR.

**Review checkpoint:** you review the pull request, merge it, and move the
ticket to Done. Claude Code never merges.

### Optional: diagrams on a ticket (Gemini)
```bash
npm run visual -- PROJ-12 diagram   # Mermaid diagram, works on the free tier
npm run visual -- PROJ-12 image     # illustration, needs billing on your Gemini key
```
The result is attached to the Jira ticket.

---

## Swapping models

Each AI sits behind one small file, so changing one does not affect the rest.

### Use a different Gemini model
Change `GEMINI_MODEL` in `.env` (e.g. to a newer or larger model). No code
changes needed.

### Use a different provider for requirements
The whole requirements step calls one function, `geminiJSON({ system, user })`,
which returns the backlog as a JavaScript object.

1. Create `src/lib/mymodel.mjs` with a function that has the same shape:
   ```js
   // src/lib/mymodel.mjs
   export async function modelJSON({ system, user }) {
     // 1. Call your provider's SDK or HTTP API with the system + user prompt.
     // 2. Ask it to answer in JSON only.
     // 3. Return the parsed object: return JSON.parse(text);
   }
   ```
2. In `src/requirements.mjs`, change the import and the one call:
   ```js
   import { modelJSON } from './lib/mymodel.mjs';
   const backlog = await modelJSON({ system: SYSTEM, user: userPrompt(brief, projectKey) });
   ```
3. Add your provider's key to `.env` and `.env.example`, and its package with
   `npm install <package>`.

The prompt, the backlog format, the review checkpoint and the Jira push stay
exactly the same. A locally hosted model (for example through Ollama) works
the same way if your data must not leave your network.

### Use a different coding agent
Claude Code is only connected through two things: the Atlassian MCP server
and the instructions in `CLAUDE.md`. Any coding agent that can connect to an
MCP server and read a project instructions file can take its place. Copy the
content of `CLAUDE.md` into whatever file that agent reads (for example
`AGENTS.md`).

### Use a different tracker instead of Jira
All Jira calls from the scripts are in `src/lib/jira.mjs` (`createIssue`,
`getIssue`, `addComment`, `addAttachment`). Re-implement those four functions
for your tracker, and give your coding agent an MCP server for the same
tracker.

---

## Customising CLAUDE.md

`templates/CLAUDE.md` is the rulebook Claude Code follows in your product
repo. Claude Code reads it automatically at the start of every session.

- **Fill in "Project notes"** with what Claude can't work out from the code:
  what the product is, how to run it and its tests, and decisions to respect
  (e.g. "no external APIs", "structured data in PostgreSQL").
- **Keep the three stages and the human checkpoints** unless you have a
  reason to change them. They are what keeps ambiguity from reaching the
  code.
- **Add decisions as you go.** When a ticket settles a design question,
  write it into Project notes so future tickets follow it.

---

## Configuration

`config/pipeline.json` sets the Jira issue types and labels the push uses:

| Key              | Default      | Meaning                                    |
|------------------|--------------|--------------------------------------------|
| `epicIssueType`  | `Epic`       | Issue type for epics                       |
| `storyIssueType` | `Story`      | Issue type for user stories                |
| `nfrIssueType`   | `Task`       | Issue type for non-functional requirements |
| `nfrLabel`       | `NFR`        | Label added to NFR tickets                 |
| `originLabel`    | `ai-drafted` | Label added to every generated ticket      |

Change these if your Jira project uses different issue type names.

---

## Files

```
.env.example           keys and settings (copy to .env)
.mcp.json              connects Claude Code to Jira (copy to your product repo)
config/pipeline.json   Jira issue types and labels
templates/CLAUDE.md    Claude Code's workflow rules (copy to your product repo)
inputs/                requirements documents (examples included)
outputs/               drafted backlogs and diagrams (git-ignored)
src/requirements.mjs   Step 1: requirements document -> backlog (Gemini)
src/push-to-jira.mjs   Step 2: backlog -> Jira tickets
src/orchestrate.mjs    runs steps 1 and 2 with the review checkpoint
src/gemini-visual.mjs  optional: ticket -> diagram/image -> Jira
src/check.mjs          checks the Gemini and Jira connections
src/lib/gemini.mjs     the only file that talks to Gemini
src/lib/jira.mjs       the only file that talks to Jira (REST API)
src/lib/env.mjs        loads .env and config
```

---

## Limitations

- **Claude Code is supervised, not fire-and-forget.** It is an agent you work
  with in a session. The review checkpoints are a feature, not a gap.
- **Epics and stories are linked with labels**, not native parent links,
  because native epic links differ between Jira project types.
- **Model names change.** Set `GEMINI_MODEL` to whatever your key can
  access.
- **Image generation needs billing** on your Gemini key. Everything else runs
  on the free tier, within its daily limits.
- **Claude Code is the paid part.** It needs a Claude subscription or API
  credits.

## License

[MIT](LICENSE)
