// The conductor. Runs the automatable part of the pipeline end to end.
//
//   npm run orchestrate -- inputs/example-brief.md          (stops at the human gate)
//   npm run orchestrate -- inputs/example-brief.md --auto    (skips the gate, pushes to Jira)
//
// The coding/testing phase (Claude Code) is intentionally NOT auto-run here — it is an
// interactive agent session you drive. See README, Phase 2.
import { isMain } from './lib/env.mjs';
import { generateBacklog } from './requirements.mjs';
import { pushBacklog } from './push-to-jira.mjs';

async function main() {
  const args = process.argv.slice(2);
  const auto = args.includes('--auto');
  const briefPath = args.find((a) => !a.startsWith('--'));

  console.log('=== Phase 1: Requirements (Gemini) ===');
  const { baseName } = await generateBacklog({ briefPath });

  if (!auto) {
    console.log('=== Paused at human gate ===');
    console.log(`Review outputs/backlog-${baseName}.review.md, edit outputs/backlog-${baseName}.json, then:  npm run push -- ${baseName}`);
    return;
  }

  console.log('\n=== Phase 1.5: Push to Jira (--auto) ===');
  await pushBacklog({ dryRun: false, backlogName: baseName });

  console.log('\n=== Phase 2 & 3 are next (manual) ===');
  console.log('• Coding/testing: open Claude Code in your repo and ask it to implement a ticket (reads tickets via the Atlassian MCP).');
  console.log('• Visuals:        npm run visual -- <TICKET-KEY> diagram');
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e.message); process.exitCode = 1; });
