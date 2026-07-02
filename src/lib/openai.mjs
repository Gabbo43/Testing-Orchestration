// ChatGPT / OpenAI wrapper — returns parsed JSON for the requirements phase.
import OpenAI from 'openai';
import { requireEnv, env } from './env.mjs';

export async function chatJSON({ system, user, model = env('OPENAI_MODEL', 'gpt-5.1') }) {
  const client = new OpenAI({ apiKey: requireEnv('OPENAI_API_KEY') });
  const resp = await client.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    response_format: { type: 'json_object' },
  });
  const content = resp.choices?.[0]?.message?.content ?? '{}';
  return JSON.parse(content);
}
