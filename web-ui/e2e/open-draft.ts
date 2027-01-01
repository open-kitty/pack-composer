import type { Page } from '@playwright/test';

import { teamRules } from '../src/app/features/charter/testing/archives';

/** Chooses an archive on the page of the drafts, through the page: Playwright's own file upload needs Node's types. */
export async function openDraft(page: Page, archive?: Blob): Promise<void> {
  await page.goto('/drafts');
  const chosen = archive ?? new Blob([await teamRules()]);
  const bytes = Array.from(new Uint8Array(await chosen.arrayBuffer()));
  await page.getByLabel('Pack archive (.tar.gz)', { exact: true }).evaluate((input: HTMLInputElement, content) => {
    const files = new DataTransfer();
    files.items.add(new File([new Uint8Array(content)], 'team-rules.tar.gz'));
    input.files = files.files;
    input.dispatchEvent(new Event('change'));
  }, bytes);
}
