// Sanity check: are Gemini and Jira reachable with your .env?
// Run:  npm run check
// (Claude Code connects to Jira separately, through MCP. See README, Setup step 5.)
import { env } from './lib/env.mjs';

async function checkGemini() {
  const key = env('GEMINI_API_KEY');
  if (!key) return '⚠️  GEMINI_API_KEY not set';
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${key}`);
  return res.ok ? `✓ Gemini reachable (model: ${env('GEMINI_MODEL', 'gemini-3.5-flash')})` : `✗ Gemini ${res.status}`;
}

async function checkJira() {
  const base = env('JIRA_BASE_URL'), email = env('JIRA_EMAIL'), token = env('JIRA_API_TOKEN');
  if (!base || !email || !token) return '⚠️  JIRA_* not fully set';
  const auth = 'Basic ' + Buffer.from(`${email}:${token}`).toString('base64');
  const res = await fetch(`${base.replace(/\/+$/, '')}/rest/api/2/myself`, { headers: { Authorization: auth, Accept: 'application/json' } });
  if (!res.ok) return `✗ Jira ${res.status}`;
  const me = await res.json();
  return `✓ Jira reachable as ${me.displayName} (project: ${env('JIRA_PROJECT_KEY', '?')})`;
}

for (const check of [checkGemini, checkJira]) {
  try { console.log(await check()); } catch (e) { console.log(`✗ ${e.message}`); }
}
