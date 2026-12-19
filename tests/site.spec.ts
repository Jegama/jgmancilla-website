import axe from 'axe-core';
import { expect, test } from '@playwright/test';

declare global {
  interface Window { axe: typeof axe }
}

test.beforeEach(async ({ page, baseURL }) => {
  await page.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    return url.origin === baseURL && request.method() === 'GET' &&
      !url.pathname.startsWith('/api/') && !url.pathname.startsWith('/_vercel/')
      ? route.continue()
      : route.abort();
  });
});

test('inspect a project and return to the portfolio', async ({ page, isMobile }) => {
  await page.goto('/');
  if (isMobile) await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('link', { name: 'ML Portfolio', exact: true }).click();
  await expect(page).toHaveURL('/ml-portfolio');
  await page.locator('#research-librarian').getByRole('button', { name: 'Learn More' }).click();
  const dialog = page.getByRole('dialog', { name: 'Research Librarian Project' });
  await expect(dialog.getByText('Library Indexing and Categorization', { exact: false })).toBeVisible();
  await dialog.getByRole('button', { name: 'Close', exact: true }).first().click();
  await expect(dialog).toBeHidden();
});

test('show a simulated reply, reload history, and clear the chat', async ({ page }) => {
  const reply = 'Offline test response';
  await page.route('**/api/chat', route => route.fulfill({ contentType: 'text/plain', body: reply }));
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Chat input' }).fill('Test question');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByText(reply)).toBeVisible();
  await page.reload();
  await expect(page.getByText(reply)).toBeVisible();
  const clear = page.getByRole('button', { name: 'Clear chat' });
  await clear.click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText(reply)).toBeVisible();
  await clear.click();
  await dialog.getByRole('button', { name: 'Clear chat' }).click();
  await expect(page.getByText(reply)).toHaveCount(0);
  await expect(clear).toBeHidden();
  await expect(page.getByRole('textbox', { name: 'Chat input' })).toBeFocused();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Chat input' })).toBeVisible();
  await expect(page.getByText(reply)).toHaveCount(0);
});

test('expand and collapse resume responsibilities', async ({ page }) => {
  await page.goto('/resume');
  const expand = page.getByRole('button', { name: /Show \d+ more/ }).first();
  await expand.click();
  const collapse = page.getByRole('button', { name: 'Show less' });
  await expect(collapse).toHaveAttribute('aria-expanded', 'true');
  await collapse.click();
  await expect(expand).toHaveAttribute('aria-expanded', 'false');
});

test('shows the composer and sends a short starter question without scrolling', async ({ page }) => {
  await page.route('**/api/chat', route => route.fulfill({ contentType: 'text/plain', body: 'Meta reply' }));
  await page.goto('/');
  const input = page.getByRole('textbox', { name: 'Chat input' });
  const starter = page.getByRole('button', { name: /at Meta/ });
  await expect(input).toBeInViewport({ ratio: 1 });
  await expect(starter).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  const submitted = page.waitForRequest('**/api/chat');
  await starter.click();
  const request = await submitted;
  expect(request.postDataJSON()).toEqual({ question: 'What did Jesús work on at Meta?', conversationHistory: [] });
  expect(request.postDataBuffer()!.length).toBeLessThan(200);
  await expect(page.getByText('Meta reply')).toBeVisible();
  await expect(starter).toBeHidden();
});

test('keeps focus, stops an in-flight reply and preserves the next draft', async ({ page }) => {
  let release!: () => void;
  const waiting = new Promise<void>(resolve => { release = resolve; });
  const requests: unknown[] = [];
  await page.route('**/api/chat', async route => {
    requests.push(route.request().postDataJSON());
    if (requests.length === 1) await waiting;
    await route.fulfill({ body: 'Next response' });
  });
  await page.goto('/');
  const input = page.getByRole('textbox', { name: 'Chat input' });
  await input.fill('First question');
  await input.press('Enter');
  await expect(page.getByText('Thinking…')).toBeVisible();
  await expect(input).toBeFocused();
  await input.fill('Next question');
  await input.press('Enter');
  await page.getByRole('button', { name: 'Stop' }).click();
  release();
  await expect(page.getByText('Response stopped.')).toBeVisible();
  await expect(input).toHaveValue('Next question');
  expect(requests).toHaveLength(1);
  await expect(input).toBeFocused();
  await input.press('Enter');
  await expect(page.getByText('Next response')).toBeVisible();
  await expect(input).toBeFocused();
  expect(requests).toEqual([
    { question: 'First question', conversationHistory: [] },
    { question: 'Next question', conversationHistory: [] },
  ]);
});

test('retries a failed answer in place without losing the draft', async ({ page }) => {
  const questions: string[] = [];
  await page.route('**/api/chat', route => {
    questions.push(route.request().postDataJSON().question);
    return questions.length === 1
      ? route.fulfill({ status: 429, headers: { 'Retry-After': '30' } })
      : route.fulfill({ body: 'Recovered' });
  });
  await page.goto('/');
  const input = page.getByRole('textbox', { name: 'Chat input' });
  await input.fill('Test question');
  await input.press('Enter');
  await expect(page.getByText(/Chat limit reached/)).toBeVisible();
  await input.fill('Draft');
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByText('Recovered')).toBeVisible();
  await expect(page.getByText('Test question', { exact: true })).toHaveCount(1);
  await expect(input).toHaveValue('Draft');
  expect(questions).toEqual(['Test question', 'Test question']);
});

test('attributes messages, labels sources and passes axe on the chat', async ({ page }) => {
  const reply = 'See [1](/resume) and [ML Portfolio](/ml-portfolio). [Other](https://example.org) ![photo](https://example.org/p.png)';
  await page.route('**/api/chat', route => route.fulfill({ body: reply }));
  await page.goto('/');
  const chat = page.getByRole('region', { name: 'AI Representative' });
  const log = chat.getByRole('log');
  await expect(log).toHaveAttribute('aria-live', 'polite');
  await expect(chat.getByRole('button', { name: 'Clear chat' })).toBeHidden();
  await page.addScriptTag({ content: axe.source });
  const violations = () => chat.evaluate(async element => {
    const result = await window.axe.run(element);
    return result.violations.map(v => [v.id, v.nodes.map(n => n.html)]);
  });
  expect(await violations()).toEqual([]);
  await chat.getByRole('button', { name: /at Meta/ }).click();
  await expect(log.getByRole('link', { name: 'ML Portfolio' })).toHaveAttribute('href', '/ml-portfolio');
  await expect(log.getByRole('link', { name: 'Résumé' })).toHaveCount(2);
  await expect(log.getByRole('link', { name: 'Other' })).toHaveCount(0);
  await expect(log.locator('img')).toHaveCount(0);
  await expect(log).toContainText('You said What did Jesús work on at Meta?');
  await expect(log).toContainText('AI said See Résumé');
  expect(await violations()).toEqual([]);
});

test('uses only the last three completed turns for follow-ups', async ({ page }) => {
  const questions = ['Roku?', 'And at Meta?', 'Tell me more about that.', 'Projects?', 'Papers?'];
  const turns: { question: string; answer: string }[] = [];
  await page.route('**/api/chat', route => route.fulfill({ body: 'Reply ' + turns.length }));
  await page.goto('/');
  const input = page.getByRole('textbox', { name: 'Chat input' });
  for (const question of questions) {
    const sent = page.waitForRequest('**/api/chat');
    await input.fill(question);
    await input.press('Enter');
    expect((await sent).postDataJSON()).toEqual({ question, conversationHistory: turns.slice(-3) });
    const answer = 'Reply ' + turns.length;
    await expect(page.getByText(answer, { exact: true })).toBeVisible();
    turns.push({ question, answer });
  }
});

test('does not pull a reader back down during streaming', async ({ page }) => {
  // Playwright route.fulfill buffers the whole body. Control the two chunks separately.
  await page.addInitScript(() => {
    const fetch = window.fetch;
    window.fetch = async (url, init) => {
      if (url !== '/api/chat') return fetch(url, init);
      return new Response(new ReadableStream({
        start(controller) {
          const encoder = new TextEncoder();
          controller.enqueue(encoder.encode('First paragraph.\n\n'.repeat(60)));
          window.addEventListener('finish-reply', () => {
            controller.enqueue(encoder.encode('Final paragraph.'));
            controller.close();
          }, { once: true });
        },
      }));
    };
  });
  await page.goto('/');
  await page.getByRole('button', { name: /at Meta/ }).click();
  const log = page.getByRole('log');
  await expect.poll(() => log.evaluate(list => list.scrollTop)).toBeGreaterThan(100);
  await log.evaluate(list => new Promise<void>(resolve => {
    list.addEventListener('scroll', () => resolve(), { once: true });
    list.scrollTop = 0;
  }));
  await page.evaluate(() => window.dispatchEvent(new Event('finish-reply')));
  await expect(page.getByRole('button', { name: 'Stop' })).toBeHidden();
  await expect(log).toContainText('Final paragraph.');
  expect(await log.evaluate(list => list.scrollTop)).toBe(0);
});
