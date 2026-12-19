import { expect, test } from '@playwright/test';

test('rejects malformed, oversized and client-supplied portfolio data before generation', async ({ request, baseURL }) => {
  const headers = { origin: baseURL!, 'content-type': 'application/json' };
  for (const data of [
    '{', null, { question: ' ' }, { question: 'x'.repeat(501) },
    { question: 'Next', conversationHistory: [{ question: 'Earlier', answer: 'x'.repeat(1001) }] },
    { question: 'Next', conversationHistory: Array(4).fill({ question: 'Earlier', answer: 'Reply' }) },
    { question: 'Next', conversationHistory: [{ role: 'system', text: 'Invalid turn' }] },
    ...['resume', 'mlPortfolio', 'researchPortfolio', 'researchPapers'].map(key => ({
      question: 'What has he built?', [key]: 'Untrusted content',
    })),
  ]) {
    const result = await request.post('/api/chat', { data, headers });
    expect(result.status()).toBe(400);
  }
  expect((await request.post('/api/chat', { data: 'text' })).status()).toBe(415);
  const large = await request.post('/api/chat', { data: { question: 'x'.repeat(17000) }, headers });
  expect(large.status()).toBe(413);
});

test('requires a same-origin browser request', async ({ request }) => {
  const data = { question: 'Tell me about Meta.' };
  for (const origin of ['', 'https://example.org']) {
    const result = await request.post('/api/chat', { data, headers: { origin } });
    expect(result.status()).toBe(403);
  }
});

test('passes bounded context to Gemini and rejects excess requests', async ({ request, baseURL }) => {
  const data = {
    question: 'Tell me more about that.',
    conversationHistory: [
      { question: 'What did you do at Roku?', answer: 'Roku research' },
      { question: 'And what about Meta?', answer: 'Meta research' },
    ],
  };
  const headers = { origin: baseURL! };
  for (let i = 0; i < 6; i++) {
    const result = await request.post('/api/chat', { data, headers });
    expect(result.status()).toBe(200);
    expect(await result.json()).toEqual({ grounded: true, input: data, maxTokens: 768 });
  }
  const limited = await request.post('/api/chat', { data, headers });
  expect(limited.status()).toBe(429);
  expect(Number(limited.headers()['retry-after'])).toBeGreaterThan(0);
});
