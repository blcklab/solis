import { expect, test } from '@playwright/test';

async function openDemo(page) {
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/');
  await expect(page).toHaveURL(/\/demo\/$/);
  await expect(page.getByRole('heading', { name: 'Lighting that knows the time.' })).toBeVisible();

  try {
    await expect(page.locator('#state-mode')).toHaveText('auto');
  } catch (error) {
    const diagnostics = [
      consoleErrors.length ? `console errors: ${consoleErrors.join(' | ')}` : 'console errors: none captured',
      pageErrors.length ? `page errors: ${pageErrors.join(' | ')}` : 'page errors: none captured',
    ].join('\n');
    throw new Error(`Solis demo did not initialize.\n${diagnostics}\n${error instanceof Error ? error.message : String(error)}`);
  }

  return { consoleErrors, pageErrors };
}

test('demo loads without browser errors', async ({ page }) => {
  const errors = await openDemo(page);
  await expect(page.locator('#state-theme')).toHaveText(/light|dark/);
  expect(errors.consoleErrors).toEqual([]);
  expect(errors.pageErrors).toEqual([]);
});

test('one-icon, four-icon, and select triggers control the same headless instance', async ({ page }) => {
  await openDemo(page);

  await page.locator('#cycle-mode').click();
  await expect(page.locator('#state-mode')).toHaveText('system');
  await expect(page.locator('#cycle-mode-label')).toHaveText('System');
  await expect(page.locator('#mode-select')).toHaveValue('system');

  await page.locator('[data-mode="light"]').click();
  await expect(page.locator('#state-mode')).toHaveText('light');
  await expect(page.locator('#cycle-mode-label')).toHaveText('Light');
  await expect(page.locator('#mode-select')).toHaveValue('light');

  await page.locator('#mode-select').selectOption('dark');
  await expect(page.locator('#state-mode')).toHaveText('dark');
  await expect(page.locator('[data-mode="dark"]')).toHaveAttribute('aria-pressed', 'true');
});

test('Auto responds live to the demo time slider', async ({ page }) => {
  await openDemo(page);
  await page.locator('[data-mode="auto"]').click();
  await page.locator('#simulation-date').fill('2026-09-10');

  await page.locator('#time-slider').evaluate((element) => {
    element.value = '0';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('#state-mode')).toHaveText('auto');
  await expect(page.locator('#state-phase')).toHaveText('night');
  await expect(page.locator('#state-theme')).toHaveText('dark');

  await page.locator('#time-slider').evaluate((element) => {
    element.value = '720';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('#state-phase')).toHaveText('day');
  await expect(page.locator('#state-theme')).toHaveText('light');
  await expect(page.locator('#time-value')).toContainText('Simulated');
});

test('intensity override and reset remain independent from mode', async ({ page }) => {
  await openDemo(page);

  await page.locator('#intensity').evaluate((element) => {
    element.value = '42';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('#intensity-value')).toContainText('42%');
  await expect(page.locator('#intensity-value')).toContainText('override');

  await page.locator('#reset-intensity').click();
  await expect(page.locator('#intensity-value')).toContainText('automatic');
});

test('System follows browser color-scheme changes', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await openDemo(page);
  await page.locator('[data-mode="system"]').click();
  await expect(page.locator('#state-theme')).toHaveText('light');

  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('#state-theme')).toHaveText('dark');
});

test('Auto falls back safely when location is cleared', async ({ page }) => {
  await openDemo(page);
  await page.locator('[data-mode="auto"]').click();
  await page.locator('#clear-location').click();

  await expect(page.locator('#location-status')).toContainText('No location');
  await expect(page.locator('#state-phase')).toHaveText('unavailable');
  await expect(page.locator('#state-solar')).toHaveText('unavailable');
  await expect(page.locator('#state-theme')).toHaveText(/light|dark/);
});
