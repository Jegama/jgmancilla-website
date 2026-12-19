import { expect, test } from '@playwright/test';

test('rejects malformed, oversized and client-supplied portfolio data before generation', async ({ request, baseURL }) => {
  const headers = { origin: baseURL!, 'content-type': 'application/json' };
  for (const data of [
    '{', null, { question: ' ' }, { question: 'x'.repeat(501) },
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
