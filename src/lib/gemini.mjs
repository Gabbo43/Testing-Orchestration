// Gemini / Google wrapper — text (diagrams, research) and image generation.
import { GoogleGenAI } from '@google/genai';
import { requireEnv, env } from './env.mjs';

function client() {
  return new GoogleGenAI({ apiKey: requireEnv('GEMINI_API_KEY') });
}

export async function geminiText({ prompt, model = env('GEMINI_MODEL', 'gemini-3.5-flash') }) {
  const ai = client();
  const resp = await ai.models.generateContent({ model, contents: prompt });
  return resp.text;
}

export async function geminiJSON({ system, user, model = env('GEMINI_MODEL', 'gemini-3.5-flash') }) {
  const ai = client();
  const resp = await ai.models.generateContent({
    model,
    contents: user,
    config: {
      systemInstruction: system,
      responseMimeType: 'application/json',
    },
  });
  return JSON.parse(resp.text);
}

export async function geminiImage({ prompt, model = env('GEMINI_IMAGE_MODEL', 'gemini-2.5-flash-image') }) {
  const ai = client();
  const resp = await ai.models.generateContent({ model, contents: prompt });
  const parts = resp.candidates?.[0]?.content?.parts ?? [];
  for (const p of parts) {
    if (p.inlineData?.data) return Buffer.from(p.inlineData.data, 'base64');
  }
  throw new Error('Gemini returned no image data. Check GEMINI_IMAGE_MODEL.');
}
