import { expect, test } from '@playwright/test';
import { renderToStaticMarkup } from 'react-dom/server';
import { Calendar } from '../src/components/ui/calendar';

// No route currently mounts Calendar. Use real DayPicker markup and the
// production stylesheet without letting the homepage hydrate over the fixture.
test.use({ javaScriptEnabled: false });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  const markup = renderToStaticMarkup(
    <div style={{ width: 'fit-content' }}>
      <Calendar
        mode="range"
        defaultMonth={new Date(2026, 4, 1)}
        today={new Date(2026, 4, 15)}
        selected={{ from: new Date(2026, 3, 29), to: new Date(2026, 4, 4) }}
      />
    </div>
  );
  await page.locator('body').evaluate((body, html) => { body.innerHTML = html; }, markup);
});

test('both month arrows receive clicks at their centers', async ({ page }) => {
  for (const name of [/previous month/i, /next month/i]) {
    const arrow = page.getByRole('button', { name });
    await arrow.click({ trial: true, timeout: 3000 });
  }
});

test('calendar paints range buttons and rounds the range across weeks', async ({ page }) => {
  const day = (date: string) => page.locator(`[data-day="${date}"]`);
  const [primary, accent] = await page.evaluate(() =>
    ['primary', 'accent'].map(token => {
      const swatch = document.createElement('span');
      swatch.style.backgroundColor = `hsl(var(--${token}))`;
      document.body.append(swatch);
      return getComputedStyle(swatch).backgroundColor;
    })
  );
  await expect(day('2026-04-29')).not.toHaveCSS('border-top-left-radius', '0px');
  await expect(day('2026-05-02')).not.toHaveCSS('border-top-right-radius', '0px');
  await expect(day('2026-05-03')).not.toHaveCSS('border-top-left-radius', '0px');
  await expect(day('2026-05-04')).not.toHaveCSS('border-top-right-radius', '0px');
  // An adjacent-month cell must not show through its rounded button corners.
  await expect(day('2026-04-30')).toHaveCSS('background-color', accent);
  await expect(day('2026-05-04')).toHaveCSS('background-color', accent);
  await expect(day('2026-05-04').getByRole('button')).toHaveCSS('background-color', primary);
  await expect(day('2026-05-01').getByRole('button')).toHaveCSS('background-color', accent);
});
