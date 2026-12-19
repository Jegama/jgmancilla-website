// Only loaded by Playwright's local Next server. Exercise the real route and
// SDK serialization without a paid model call or any external network traffic.
if (process.env.GEMINI_API_KEY !== 'local-smoke-only') throw new Error('Expected test key');
const originalFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  const { hostname } = new URL(url.url ?? url);
  if (hostname === '127.0.0.1' || hostname === 'localhost') return originalFetch(url, init);
  if (hostname !== 'generativelanguage.googleapis.com') throw new Error('Unexpected test host');

  const payload = JSON.parse(init.body);
  const sources = payload.systemInstruction.parts[0].text;
  const text = JSON.stringify({
    grounded: ['AnyTickets', 'Roku', 'Meta'].every(term => sources.includes(term)),
    input: JSON.parse(payload.contents[0].parts[0].text),
    maxTokens: payload.generationConfig.maxOutputTokens,
  });
  const event = { candidates: [{ content: { role: 'model', parts: [{ text }] }, finishReason: 'STOP' }] };
  return new Response(`data: ${JSON.stringify(event)}\n\n`, {
    headers: { 'content-type': 'text/event-stream' },
  });
};
