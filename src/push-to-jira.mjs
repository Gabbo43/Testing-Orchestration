// PHASE 1.5 — Push the (human-approved) backlog into Jira.
// This is the "automate the engineer typing tickets into Jira" step.
// Run `npm run push -- --dry-run` first to preview without creating anything.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, env, loadConfig, isMain } from './lib/env.mjs';
import { createIssue } from './lib/jira.mjs';

function acText(acList = []) {
  if (!acList.length) return '';
  return '\n\nAcceptance criteria:\n' + acList.map((a) => `* ${a}`).join('\n');
}

export async function pushBacklog({ dryRun = false } = {}) {
  const cfg = loadConfig();
  const projectKey = env('JIRA_PROJECT_KEY', 'PROJ');
  const file = path.join(ROOT, 'outputs', 'backlog.json');
  if (!fs.existsSync(file)) throw new Error('outputs/backlog.json not found. Run `npm run requirements` first.');
  const backlog = JSON.parse(fs.readFileSync(file, 'utf8'));

  const created = [];
  const originLabel = cfg.jira.originLabel;

  for (const epic of backlog.epics || []) {
    const epicLabel = `epic-${epic.summary.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30)}`;
    console.log(`\n[Epic] ${epic.summary}`);
    let epicKey = '(dry-run)';
    if (!dryRun) {
      const res = await createIssue({
        projectKey, issueType: cfg.jira.epicIssueType,
        summary: epic.summary,
        description: epic.goal || '',
        labels: [originLabel, epicLabel],
      });
      epicKey = res.key;
      created.push({ type: 'Epic', key: epicKey, summary: epic.summary });
      console.log(`  created ${epicKey}`);
    }

    for (const story of epic.stories || []) {
      const desc = `${story.summary}${acText(story.acceptanceCriteria)}\n\nEpic: ${epic.summary}`;
      if (dryRun) {
        console.log(`  · Story [${story.priority || '—'}] ${story.summary}`);
        continue;
      }
      const res = await createIssue({
        projectKey, issueType: cfg.jira.storyIssueType,
        summary: story.summary,
        description: desc,
        labels: [originLabel, epicLabel, ...(story.labels || [])],
      });
      created.push({ type: 'Story', key: res.key, summary: story.summary });
      console.log(`  created ${res.key}  ${story.summary.slice(0, 60)}`);
    }
  }

  for (const nfr of backlog.nfrs || []) {
    const summary = `[NFR] ${nfr.category}: ${nfr.requirement}`.slice(0, 250);
    if (dryRun) { console.log(`\n[NFR] ${summary}`); continue; }
    const res = await createIssue({
      projectKey, issueType: cfg.jira.nfrIssueType,
      summary,
      description: `${nfr.requirement}${acText(nfr.acceptanceCriteria)}`,
      labels: [originLabel, cfg.jira.nfrLabel, nfr.category.toLowerCase()],
    });
    created.push({ type: 'NFR', key: res.key, summary });
    console.log(`\n[NFR] created ${res.key}`);
  }

  if (dryRun) {
    console.log(`\nDRY RUN — nothing was created. Remove --dry-run to push for real.`);
    return created;
  }

  fs.writeFileSync(path.join(ROOT, 'outputs', 'backlog.created.json'), JSON.stringify(created, null, 2));
  console.log(`\n✓ Created ${created.length} issues in ${projectKey}. Keys saved to outputs/backlog.created.json`);
  console.log(`  Next: open Claude Code in your repo and let it build from these tickets (see README, Phase 2).`);
  return created;
}

if (isMain(import.meta.url)) {
  const dryRun = process.argv.includes('--dry-run');
  pushBacklog({ dryRun }).catch((e) => { console.error(e.message); process.exit(1); });
}
