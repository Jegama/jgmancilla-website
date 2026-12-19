import { expect, test } from '@playwright/test';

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
  await page.getByRole('button', { name: 'Clear chat' }).click();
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
