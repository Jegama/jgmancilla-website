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
