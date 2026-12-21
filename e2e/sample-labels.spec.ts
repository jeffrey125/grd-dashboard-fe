import { readFile, writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { accountFixture } from '@test/auth-fixture';
import { installLiveFixture } from './live-fixture';

test('admin places additional copies and reviews the PDF without losing the batch', async ({
  page,
}, info) => {
  await installLiveFixture(page);
  await page.route('**/api/v1/auth/me', (route) =>
    route.fulfill({ json: { ...accountFixture, role: 'admin' } }),
  );
  await page.route('**/admin/sample-labels/samples/15483', (route) =>
    route.fulfill({
      json: {
        sampleNumber: '15483',
        ingredients: [{ id: 'ginger', name: 'Organic Ginger Powder' }],
      },
    }),
  );
  const pdf = await page.pdf();
  let positions: unknown;
  await page.route('**/admin/sample-labels/pdf', (route) => {
    positions = route.request().postDataJSON().layout;
    return route.fulfill({ body: pdf, contentType: 'application/pdf' });
  });
  await page.goto('/admin/sample-labels');
  await page.getByLabel('Sample number').fill('15483');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByLabel('Organic Ginger Powder').check();
  await page.getByLabel('Copies').fill('3');
  await page.getByRole('button', { name: 'Add to batch' }).click();
  await page.getByRole('button', { name: 'Custom', exact: true }).click();
  await page.getByLabel('Quantity', { exact: true }).fill('5');
  await page.getByLabel('Quantity', { exact: true }).press('Enter');
  await expect(page.getByRole('status').filter({ hasText: 'copy 4 of 5' })).toBeVisible();
  await page.getByRole('button', { name: 'Slot 6, empty', exact: true }).click();
  await page.getByRole('button', { name: 'Slot 9, empty', exact: true }).click();
  if (process.env.UPDATE_LABEL_HELP === 'true' && info.project.name === 'chromium') {
    const main = page.locator('main');
    const box = await main.boundingBox();
    if (!box) throw new Error('Missing workspace');
    const markers = [];
    for (const target of [
      page.getByLabel('Sample number'),
      page.getByLabel('Quantity', { exact: true }),
      page.getByRole('button', { name: 'Slot 6, Organic Ginger Powder' }),
    ]) {
      const rect = await target.boundingBox();
      if (!rect) throw new Error('Missing marker');
      markers.push({
        x: (100 * (rect.x - box.x + 5)) / box.width,
        y: (100 * (rect.y - box.y + 6)) / box.height,
      });
    }
    await page.mouse.move(0, 0);
    await page.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
          .map((a) => a.finished.catch(() => undefined)),
      ),
    );
    await main.screenshot({ path: 'public/help/screenshots/sample-labels.png' });
    await writeFile(
      '/tmp/sample-label-help.json',
      JSON.stringify({ width: box.width, height: box.height, markers }),
    );
  }
  await page.getByRole('button', { name: 'Preview PDF' }).click();
  await expect(page.locator('.react-pdf__Page canvas')).toBeVisible();
  expect(positions).toEqual([1, 2, 3, 6, 9].map((slot) => ({ page: 0, slot })));
  const downloading = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download PDF' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('AveryLabel_GRDSample_15483.pdf');
  expect(await readFile(await download.path())).toEqual(pdf);
  await page.getByRole('button', { name: 'Back to placement' }).click();
  await expect(page.getByLabel('Quantity', { exact: true })).toHaveValue('5');
  await page.getByRole('button', { name: 'Add to batch' }).click();
  await expect(page.getByText('Merge duplicate entries?')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Add sheet' }).click();
  await page.getByRole('button', { name: 'Preview PDF' }).click();
  await page.getByRole('button', { name: 'Remove empty sheets' }).click();
  await expect(page.locator('.react-pdf__Page canvas')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  if (info.project.name.includes('mobile'))
    await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('link', { name: 'Help', exact: true }).click();
  await page.getByRole('button', { name: 'Stay on page' }).click();
  await expect(page.getByLabel('Quantity', { exact: true })).toHaveValue('5');
  if (info.project.name.includes('mobile'))
    await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('link', { name: 'Help', exact: true }).click();
  await page.getByRole('button', { name: 'Discard and leave' }).click();
  await expect(page).toHaveURL(/help/);
});

test('Download PDF lists the distinct sample numbers from the previewed batch', async ({
  page,
}) => {
  await installLiveFixture(page);
  await page.route('**/api/v1/auth/me', (route) =>
    route.fulfill({ json: { ...accountFixture, role: 'admin' } }),
  );
  await page.route('**/admin/sample-labels/samples/*', (route) => {
    const sampleNumber = route.request().url().split('/').at(-1);
    return route.fulfill({
      json: { sampleNumber, ingredients: [{ id: 'ginger', name: 'Ginger' }] },
    });
  });
  const pdf = await page.pdf();
  await page.route('**/admin/sample-labels/pdf', (route) =>
    route.fulfill({ body: pdf, contentType: 'application/pdf' }),
  );
  await page.goto('/admin/sample-labels');
  for (const number of ['15559', '15560', '15561', '15562']) {
    await page.getByLabel('Sample number').fill(number);
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(page.getByText(`Sample #${number}`, { exact: true })).toBeVisible();
    await page.getByRole('checkbox', { name: 'Ginger' }).check();
    await page.getByRole('button', { name: 'Add to batch' }).click();
  }
  await page.getByRole('button', { name: 'Preview PDF' }).click();
  await expect(page.locator('.react-pdf__Page canvas')).toBeVisible();
  const downloading = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download PDF' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('AveryLabel_GRDSample_15559_15560_15561_15562.pdf');
  expect(await readFile(await download.path())).toEqual(pdf);
});
