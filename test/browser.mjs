import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { header } from '../src/core.ts';

const browser = await chromium.launch({channel: 'chrome'});
try {
  const page = await browser.newPage({viewport: {width: 1360, height: 900}});
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(new URL('../dist/WaferScope.html', import.meta.url).href);
  assert.deepEqual(errors, []);
  assert.match(await page.innerText('#cards'), /43 of 48/);
  assert.equal(await page.locator('#map rect').count(), 137);
  await page.getByRole('button', {name:'W-036'}).click();
  assert.match(await page.innerText('#reading'), /104.36/);
  await page.selectOption('#metric', 'pressure');
  assert.match(await page.innerText('#reading'), /mTorr/);
  await page.selectOption('#lot', 'LOT-243');
  await page.selectOption('#tool', 'PVD-02');
  assert.match(await page.innerText('#cards'), /of 6 wafers/);
  await page.click('#log');
  await page.fill('#search', '036');
  const download = page.waitForEvent('download');
  await page.click('#export');
  const csv = await readFile(await (await download).path(), 'utf8');
  assert.equal(csv.split('\n').length, 2);
  assert.match(csv, /REVIEW,thickness[|]pressure/);

  await page.click('#import');
  const upload = async value => {
    await page.setInputFiles('#file', { name:'input.csv', mimeType:'text/csv', buffer:Buffer.from(value) });
    await page.click('#load');
  };
  await upload('invalid');
  await page.waitForSelector('#fileError:not(:empty)');
  await upload(header + '\nA,L,T,2026-03-01T00:00Z,450,5,50,101');
  await page.waitForSelector('#upload', {state:'hidden'});
  assert.match(await page.innerText('#map'), /Single reading/);
  await page.click('#spec');
  await page.fill('#thickness1','100');
  await page.click('#limits .primary');
  assert.match(await page.innerText('#cards'), /0 of 1/);
  await page.reload();
  await page.setViewportSize({width:390,height:844});
  await page.waitForSelector('#map rect');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  console.log('Offline Chrome checks passed');
} finally {
  await browser.close();
}
