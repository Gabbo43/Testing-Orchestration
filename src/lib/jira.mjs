// Minimal Jira Cloud REST v2 client (plain-text descriptions, no ADF headache).
import fs from 'node:fs';
import path from 'node:path';
import { env, requireEnv } from './env.mjs';

function authHeader() {
  const email = requireEnv('JIRA_EMAIL');
  const token = requireEnv('JIRA_API_TOKEN');
  return 'Basic ' + Buffer.from(`${email}:${token}`).toString('base64');
}

function baseUrl() {
  return requireEnv('JIRA_BASE_URL').replace(/\/+$/, '');
}

async function jira(pathname, { method = 'GET', body, headers = {} } = {}) {
  const res = await fetch(`${baseUrl()}${pathname}`, {
    method,
    headers: {
      Authorization: authHeader(),
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Jira ${method} ${pathname} -> ${res.status}: ${text}`);
  return text ? JSON.parse(text) : {};
}

export async function createIssue({ projectKey, summary, description = '', issueType = 'Story', labels = [] }) {
  const fields = {
    project: { key: projectKey },
    summary: summary.slice(0, 250),
    description,
    issuetype: { name: issueType },
  };
  if (labels.length) fields.labels = labels.map((l) => String(l).trim().replace(/\s+/g, '-'));
  return jira('/rest/api/2/issue', { method: 'POST', body: { fields } }); // -> { id, key, self }
}

export async function getIssue(key) {
  return jira(`/rest/api/2/issue/${key}?fields=summary,description,issuetype,labels,status`);
}

export async function addComment(key, text) {
  return jira(`/rest/api/2/issue/${key}/comment`, { method: 'POST', body: { body: text } });
}

export async function addAttachment(key, filePath) {
  const form = new FormData();
  form.append('file', new Blob([fs.readFileSync(filePath)]), path.basename(filePath));
  const res = await fetch(`${baseUrl()}/rest/api/2/issue/${key}/attachments`, {
    method: 'POST',
    headers: { Authorization: authHeader(), 'X-Atlassian-Token': 'no-check' },
    body: form, // fetch sets the multipart boundary automatically
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Jira attach -> ${res.status}: ${text}`);
  return JSON.parse(text);
}

export async function whoAmI() {
  return jira('/rest/api/2/myself');
}
