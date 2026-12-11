import { expect, test, type Page } from '@playwright/test';
import { renderToStaticMarkup } from 'react-dom/server';
import { Calendar, type CalendarProps } from '../src/components/ui/calendar';

// No route currently mounts Calendar. Use real DayPicker markup and the
// production stylesheet without letting the homepage hydrate over the fixture.
test.use({ javaScriptEnabled: false });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

async function showCalendar(page: Page, selection: CalendarProps) {
  const markup = renderToStaticMarkup(
    <div style={{ width: 'fit-content' }}>
      <Calendar
        {...selection}
        defaultMonth={new Date(2026, 4, 1)}
        today={new Date(2026, 4, 15)}
      />
    </div>
  );
  await page.locator('body').evaluate((body, html) => { body.innerHTML = html; }, markup);
}

test('both month arrows receive clicks at their centers', async ({ page }) => {
  await showCalendar(page, { mode: 'single' });
  for (const name of [/previous month/i, /next month/i]) {
    const arrow = page.getByRole('button', { name });
    await arrow.click({ trial: true, timeout: 3000 });
  }
});

test('calendar paints range buttons and rounds the range across weeks', async ({ page }) => {
  await showCalendar(page, {
    mode: 'range',
    selected: { from: new Date(2026, 3, 29), to: new Date(2026, 4, 4) },
  });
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
  // Both the endpoint and the middle outside the month use a single tinted
  // layer, so the rounded button corners cannot interrupt the band.
  const muted = await day('2026-04-28').getByRole('button').evaluate(el => getComputedStyle(el).color);
  for (const date of ['2026-04-29', '2026-04-30']) {
    const cell = day(date);
    const button = cell.getByRole('button');
    await expect(button).toHaveCSS('color', muted);
    await expect(button).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(cell).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(cell).not.toHaveCSS('background-color', accent);
    await expect(cell).toHaveCSS('box-shadow', 'none');
  }
  await expect(day('2026-05-04')).toHaveCSS('background-color', accent);
  await expect(day('2026-05-04').getByRole('button')).toHaveCSS('background-color', primary);
  await expect(day('2026-05-01').getByRole('button')).toHaveCSS('background-color', accent);
});

test('a single outside selection stays outlined and rounded after losing focus', async ({ page }) => {
  for (const selected of [new Date(2026, 3, 26), new Date(2026, 3, 30), new Date(2026, 5, 6)]) {
    await showCalendar(page, { mode: 'single', selected });
    const cell = page.getByRole('gridcell', { selected: true });
    await cell.getByRole('button').focus();
    await cell.getByRole('button').blur();
    await expect(cell).not.toHaveCSS('border-top-left-radius', '0px');
    await expect(cell).not.toHaveCSS('border-top-right-radius', '0px');
    await expect(cell).not.toHaveCSS('box-shadow', 'none');
  }
});
