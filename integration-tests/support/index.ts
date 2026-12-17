import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';

export async function checkErrors(page: Page) {
  const windowError = await page.evaluate(
    () => (window as Window & { windowError?: string }).windowError,
  );
  // Consoles up to 4.21 initialise windowError to null, later ones leave it undefined; only a
  // value means an error was caught.
  expect(windowError ?? undefined, 'Console JS error detected').toBeUndefined();
}
