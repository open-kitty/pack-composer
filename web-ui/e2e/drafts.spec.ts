import { expect, test } from '@playwright/test';

import { openDraft } from './open-draft';

/** What only a browser shows of a draft: jsdom leaves the focus on a disabled button, and a browser takes it away. */
test('"Save as a file" keeps the focus while the draft is packed, and after it', async ({ page }) => {
  await openDraft(page);
  const save = page.getByRole('button', { name: 'Save as a file' });
  await expect(save).toBeVisible();
  // Packing waits until it is let go on.
  await page.evaluate(() => {
    const close = WritableStreamDefaultWriter.prototype.close;
    WritableStreamDefaultWriter.prototype.close = async function () {
      await new Promise<void>((goOn) => addEventListener('go on', () => goOn(), { once: true }));
      return close.call(this);
    };
  });
  await save.focus();
  await page.keyboard.press('Enter');
  await expect(save).toBeDisabled();
  // A browser takes the focus away with the next picture.
  await page.evaluate(() => new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn))));
  await expect(save).toBeFocused();
  await page.evaluate(() => dispatchEvent(new Event('go on')));
  await expect(page.getByRole('heading', { name: /was handed to the browser/ })).toBeVisible();
  await expect(save).toBeEnabled();
  await expect(save).toBeFocused();
});
