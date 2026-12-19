import 'server-only';

import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  throw new Error('GEMINI_API_KEY is not set in environment variables');
}

const ai = new GoogleGenAI({ apiKey });

export async function* generateGeminiContentStream(systemInstruction: string, question: string, signal: AbortSignal) {
  const stream = await ai.models.generateContentStream({
    model: 'gemini-3.5-flash-lite',
    contents: question,
    config: {
      systemInstruction,
      abortSignal: signal,
      httpOptions: { retryOptions: { attempts: 1 } },
      maxOutputTokens: 768,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });
  for await (const chunk of stream) {
    if (chunk.text) yield chunk.text;
  }
}
