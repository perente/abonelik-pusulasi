import assert from 'node:assert/strict';
import { access, mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { additionalChecks } from './extra-cases.mjs';
import { subscriptionChecks } from './subscription-cases.mjs';
import { createServer } from 'vite';

const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
let executablePath;
if (process.platform === 'win32') {
  try { await access(chrome); executablePath = chrome; } catch { /* Use Playwright Chromium if installed. */ }
}
const browser = await chromium.launch({ executablePath, headless: true });
const output = new URL('./screenshots/', import.meta.url);
await mkdir(output, { recursive: true });
const stateKey = 'abonelik-pusulasi-v4';
const cases = [];
const errors = [];

async function scenario(label, exercise, options = {}) {
  const page = await browser.newPage({ viewport: options.viewport ?? { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: options.mobile !== false, hasTouch: options.mobile !== false });
  page.setDefaultTimeout(4500);
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (!response.ok() && response.status() !== 304 && response.url().startsWith(base)) errors.push(response.status() + ' ' + response.url()); });
  const button = (name, exact = true) => page.getByRole('button', { name, exact });
  const heading = name => page.getByRole('heading', { name, exact: true });
  const labelOf = name => page.getByLabel(name, { exact: true });
  const choose = async (name, option) => {
    await page.getByRole('combobox', { name, exact: true }).click();
    await page.getByRole('listbox', { name, exact: true }).getByRole('option', { name: option, exact: true }).click();
  };
  const nav = name => page.getByRole('navigation').getByRole('button', { name, exact: true });
  const state = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), stateKey);
  const present = locator => locator.first().waitFor({ state: 'visible' });
  const shot = async filename => {
    await page.evaluate(() => Promise.all([document.fonts.ready, ...Array.from(document.images).map(image => image.decode())]));
    await page.screenshot({ path: new URL(filename + '.png', output).pathname.replace(/^\/(?=[A-Z]:)/i, '').replaceAll('%20', ' '), animations: 'disabled' });
  };
  const setup = async (choice, method = 'Card A', month = 'November', capture) => {
    await nav('Statement').click();
    assert(await button('Continue').isDisabled());
    await choose('Select payment method', method);
    await choose('Select month', month);
    assert(await button('Continue').isDisabled());
    await page.getByRole('radio', { name: new RegExp('^' + choice, 'i') }).check();
    if (capture) await shot(capture);
    await button('Continue').click();
    await present(heading(method + ' · ' + month));
  };
  try {
    await page.goto(base + '?demo=' + (options.pre ? 'pre-g1' : 'post-g1'), { timeout: 15000 });
    if (!options.lock) {
      await button(/Abonelik Pusulas/, false).first().click();
      if (!options.onboarding) await button('Skip').click();
    }
    await exercise({ page, button, heading, labelOf, choose, nav, state, present, shot, setup });
    cases.push({ scenario: label, result: 'passed' });
    console.log('PASS ' + label);
  } catch (error) {
    cases.push({ scenario: label, result: 'failed', error: String(error) });
    console.error('FAIL ' + label + '\n' + error);
    await shot('failure-' + cases.length).catch(() => {});
  } finally { await page.close(); }
}

try {
  await scenario('Onboarding, Home totals, logos, and fixed navigation', async ({ page, button, heading, state, present, shot, nav }) => {
    await present(heading('Home').or(page.getByRole('dialog')));
    assert.equal(await page.locator('main').getAttribute('inert'), '');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Skip');
    await page.locator('[role=dialog]').focus();
    await shot('A1-Onboarding-1');
    await button('Continue').click();
    await present(page.getByRole('dialog', { name: 'Stay in control' }));
    await shot('A1-Onboarding-2');
    await button('Continue').click();
    await present(page.getByRole('dialog', { name: 'Check your payments' }));
    await shot('A1-Onboarding-3');
    await button('Get started').click();
    await present(heading('Your Subscriptions (5)'));
    assert.equal((await state()).onboarded, true);
    assert.match(await page.locator('.summary').innerText(), /₺652[\s\S]*₺7,824/);
    await shot('A1');
    const navY = (await page.locator('.bottom-nav').boundingBox()).y;
    const indicator = page.locator('.scroll-indicator');
    await present(indicator);
    const thumb = indicator.locator('span');
    assert.equal(await thumb.evaluate(element => element.style.top), '0%');
    const exxen = button(/Exxen Card A/, false);
    await exxen.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => parseFloat(document.querySelector('.scroll-indicator span')?.style.top ?? '0') > 0);
    assert.equal((await page.locator('.bottom-nav').boundingBox()).y, navY);
    await exxen.click();
    await present(button('Edit'));
    await page.reload();
    assert.equal(await page.getByRole('dialog').count(), 0);
    await present(nav('Home'));
  }, { onboarding: true });

  await scenario('G1 add Exxen, preserve unknown date, update counts, prevent duplicate', async ({ choose, page, button, heading, labelOf, nav, state, present, shot }) => {
    assert.equal((await state()).subscriptions.length, 4);
    await nav('Add').click();
    await page.locator('.scroll-indicator').waitFor({ state: 'hidden' });
    await shot('A2');
    await labelOf('Search services').fill('exx');
    assert.equal(await page.locator('.popular button').count(), 1);
    await button('Exxen').click();
    await labelOf('Amount').fill('160');
    await labelOf('Amount').blur();
    await choose('Purchase channel', 'Website');
    await choose('Payment method', 'Card A');
    await shot('A3');
    await button('Save subscription').click();
    await present(page.getByRole('status').filter({ hasText: 'Exxen Added' }));
    await present(page.getByText('Missing Payment Date'));
    assert.equal((await state()).subscriptions[0].next, '');
    await shot('A4-With-notification');
    await nav('Home').click();
    await button('Cards Manage payment methods').click();
    await present(button(/Card A 2 subscriptions.*₺399/, false));
    await nav('Home').click();
    await button('Channels Manage purchase channels').click();
    await present(button(/Website 3 subscriptions/, false));
    await nav('Add').click();
    await button('Exxen').click();
    await labelOf('Amount').fill('160');
    page.once('dialog', dialog => dialog.dismiss());
    await button('Save subscription').click();
    assert.equal((await state()).subscriptions.filter(item => item.name === 'Exxen').length, 1);
    await page.reload();
    await present(heading('Your Subscriptions (5)'));
    await button('Subscriptions Manage your subscriptions').click();
    await button('Add Date').click();
    await labelOf('Next payment date').fill('2026-12-20');
    await button('Save changes').click();
    assert.equal((await state()).subscriptions.find(item => item.name === 'Exxen').next, '2026-12-20');
  }, { pre: true });

  await scenario('G2 YouTube cancellation instructions and saved reminder', async ({ choose, page, button, present, shot, labelOf, state }) => {
    await button('Subscriptions Manage your subscriptions').click();
    await shot('A4');
    await button(/^YouTube .*Papara/, false).click();
    await shot('A5');
    const reminder = page.locator('.details .field').filter({ has: page.getByText('Reminder', { exact: true }) });
    assert.equal(await reminder.locator('button, a, [tabindex], svg').count(), 0);
    await reminder.getByText('2 days before', { exact: true }).click();
    await present(reminder);
    const editWeight = await button('Edit').evaluate(node => getComputedStyle(node).fontWeight);
    assert.equal(editWeight, '600');
    await button('Edit').click();
    await labelOf('Amount').fill('164.50');
    const reminderEdit = button('2 days before');
    assert.equal(await reminderEdit.locator('svg').count(), 1);
    await reminderEdit.click();
    const settingsTitle = page.getByRole('heading', { name: 'Edit Reminder Settings' });
    await present(settingsTitle);
    assert.equal(await settingsTitle.evaluate(node => getComputedStyle(node).fontWeight), editWeight);
    await choose('Before renewal timing', '7 days before');
    await button('Back').click();
    await present(reminderEdit);
    assert.equal(await labelOf('Amount').inputValue(), '164.50');
    await reminderEdit.click();
    await present(labelOf('Before renewal timing').getByText('2 days before', { exact: true }).first());
    await choose('Before renewal timing', '5 days before');
    await button('Save settings').click();
    await present(button('5 days before'));
    assert.equal(await labelOf('Amount').inputValue(), '164.50');
    assert.equal((await state()).subscriptions.find(item => item.name === 'YouTube').amount, 15900);
    await button('Save changes').click();
    await present(reminder.getByText('5 days before', { exact: true }));
    assert.equal((await state()).subscriptions.find(item => item.name === 'YouTube').reminders.renewalDays, 5);
    await button('How to cancel').click();
    await present(page.getByText(/Open Paid memberships/));
    assert.equal(await page.getByRole('link', { name: 'Open cancel page' }).getAttribute('href'), 'https://www.youtube.com/paid_memberships');
    await shot('A6');
    await button('Remind me to cancel').click();
    await present(page.getByRole('dialog'));
    await choose('Cancellation reminder timing', /^2 days before renewal/);
    await shot('A7');
    await button('Save Reminder').click();
    await present(page.getByRole('status').filter({ hasText: 'Reminder Saved' }));
    await present(page.getByText('Reminder: 2 days before renewal'));
    assert.equal((await state()).subscriptions.find(item => item.name === 'YouTube').cancelDays, 2);
    await shot('A8');
  });

  await scenario('G3 checklist, sheet dismissal, and recorded card transfers', async ({ choose, page, button, labelOf, present, shot, state }) => {
    await button('Cards Manage payment methods').click();
    await shot('A9');
    await button(/Card A 2 subscriptions/, false).click();
    await shot('A10');
    await button('Card settings').click();
    await shot('A11');
    await button('Cancel').click();
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    await button('Card settings').click();
    await page.goBack();
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    await button('Card settings').click();
    await button('Card changed / renewed').click();
    assert(await labelOf('Mark Exxen as done').isDisabled());
    await shot('A12');
    await choose('Move Exxen to', 'Papara');
    await labelOf('Mark Exxen as done').check();
    await present(page.getByText('1 of 2 done'));
    await shot('A12-Checkbox-1-of-2');
    await choose('Move Disney+ to', 'Papara');
    await labelOf('Mark Disney+ as done').check();
    await present(page.getByText('2 of 2 done'));
    await labelOf('Mark Exxen as done').uncheck();
    await present(page.getByText('1 of 2 done'));
    await labelOf('Mark Exxen as done').check();
    await shot('A12-Checkbox-2-of-2');
    await button('Save changes').click();
    await present(button(/Card A 0 subscriptions/, false));
    await present(button(/Papara 3 subscriptions.*₺558/, false));
    await shot('A12-Success');
    assert.equal((await state()).subscriptions.filter(item => item.method === 'Papara').length, 3);
  });

  await scenario('G4 manual checking, difference entry, missing payment, and persistence', async ({ page, nav, button, labelOf, present, shot, state, setup }) => {
    await nav('Statement').click();
    await shot('A13');
    await setup('manual', 'Card A', 'November', 'A13-Manual');
    await present(page.getByText('0/2 checked'));
    await shot('A14');
    await button('Exxen Matches').click();
    await present(page.getByText('1/2 checked'));
    await shot('A15-Checkbox-1-of-2');
    await button('Disney+ Different').click();
    await labelOf('Amount on statement for Disney+').fill('249');
    await shot('A15-Different-Dropdown');
    await button('Save amount').click();
    await present(page.getByText('2/2 checked'));
    await shot('A15-Checkbox-2-of-2');
    assert.equal((await state()).subscriptions.find(item => item.name === 'Disney+').amount, 24900);
    await button('Payment not in my list').click();
    await labelOf('Subscription name').fill('GOOGLE*');
    await labelOf('Amount').fill('79');
    await button('Turn into subscription').click();
    await present(page.getByRole('status').filter({ hasText: 'Subscription added successfully' }));
    await page.reload();
    await setup('manual');
    await present(page.getByText('2/3 checked'));
    await button('Payment not in my list').click();
    await labelOf('Subscription name').fill('GOOGLE*');
    await labelOf('Amount').fill('79');
    await button('Turn into subscription').click();
    await present(page.getByRole('alert').filter({ hasText: 'already in your subscriptions' }));
  });

  await scenario('G4 automatic sample with a self-paid share, unsupported file, inline edit, and safe import', async ({ choose, page, button, labelOf, present, shot, state, setup, heading }) => {
    await button('Subscriptions Manage your subscriptions').click();
    await page.locator('.sub-card').filter({ hasText: 'Exxen' }).getByRole('button').first().click();
    await button('Edit').click();
    await page.getByRole('switch', { name: 'Shared subscription' }).click();
    await labelOf('Number of people').fill('2');
    await choose('Paid by', 'You');
    await labelOf('Your share').fill('80');
    await button('Save changes').click();
    await present(page.locator('.details').getByText('Your share: ₺80'));
    await setup('automatic', 'Card A', 'November', 'A13-Automatic');
    assert(await button('Save & process').isDisabled());
    await labelOf('Upload PDF file').setInputFiles({ name: 'not.pdf.txt', mimeType: 'text/plain', buffer: Buffer.from('not a pdf') });
    await present(page.getByRole('alert').filter({ hasText: 'Choose a valid PDF' }));
    assert(await button('Save & process').isDisabled());
    await labelOf('Upload PDF file').setInputFiles({ name: 'card_a_november.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 fabricated') });
    await button('Save & process').click();
    await present(page.getByRole('alert').filter({ hasText: 'bundled demo statement' }));
    await button('Use sample PDF').click();
    await present(page.getByText('card_a_november.pdf', { exact: true }));
    await shot('A13-Automatic-Compare');
    await labelOf('Upload PDF file').setInputFiles('public/card_a_november.pdf');
    await button('Save & process').click();
    await present(heading('Comparison Results'));
    await shot('A13-Automatic-Compare-Results');
    const exxen = page.locator('.result-card').filter({ hasText: 'Exxen' });
    await present(exxen.getByText('Expected ₺160 · Paid ₺160'));
    await present(exxen.getByText('Matches'));
    const google = page.locator('.result-card').filter({ hasText: 'GOOGLE*' });
    const disney = page.locator('.result-card').filter({ hasText: 'Disney+' });
    const originalY = await google.evaluate(node => node.offsetTop);
    await button('Update amount').click();
    assert(await google.evaluate(node => node.offsetTop) > originalY);
    assert(await disney.evaluate(node => node.getBoundingClientRect().bottom) <= await google.evaluate(node => node.getBoundingClientRect().top));
    await labelOf('Amount on statement for Disney+').blur();
    await shot('A13-Automatic-Compare-Difference');
    await button('Cancel').click();
    assert.equal((await state()).subscriptions.find(item => item.name === 'Disney+').amount, 23900);
    await button('Update amount').click();
    await button('Save amount').click();
    await present(page.getByText('Amount Updated'));
    await present(page.getByText('Expected ₺249 · Paid ₺249'));
    await shot('A13-Automatic-Compare-Updated');
    await button('Switch to manual comparison').click();
    await present(heading('Card A · November'));
    await present(heading('Check payments manually'));
    await button('Back').click();
    await button('Add as subscription').click();
    assert.equal(await labelOf('Subscription name').inputValue(), 'GOOGLE*');
    assert.equal(await labelOf('Next payment date').inputValue(), '2026-12-12');
    await shot('A16');
    await button('Turn into subscription').click();
    await present(page.getByRole('status').filter({ hasText: 'Subscription added successfully' }));
    await shot('A4-Update-after-statement');
    await page.reload();
    await setup('automatic');
    await button('Use sample PDF').click();
    await button('Save & process').click();
    await present(heading('Comparison Results'));
    assert.equal(await button('Add as subscription').count(), 0);
    assert.equal((await state()).subscriptions.filter(item => item.name === 'GOOGLE*').length, 1);
  });

  await scenario('G4 unsupported month and card context', async ({ page, button, present, setup, heading }) => {
    await setup('automatic', 'Papara', 'December');
    await present(page.getByText('Automatic comparison is available only for the Card A November demo.'));
    assert(await button('Save & process').isDisabled());
    await button('Switch to manual comparison').click();
    await present(heading('Papara · December'));
    await present(heading('Check payments manually'));
  });

  await scenario('G5 edit channel directly, alternative channel list, persistence', async ({ choose, page, nav, button, labelOf, present, shot, state }) => {
    await button('Subscriptions Manage your subscriptions').click();
    await button(/Exxen Missing Payment Date/, false).click();
    await button('Edit').click();
    await shot('A5-Edit');
    await choose('Purchase channel', 'Google Play');
    await button('Save changes').click();
    await present(page.getByText('Google Play', { exact: true }));
    await nav('Home').click();
    await button('Channels Manage purchase channels').click();
    await present(button(/Website 2 subscriptions/, false));
    await present(button(/Google Play 1 subscription/, false));
    await shot('A19-Updated');
    await button(/Google Play 1 subscription/, false).click();
    await shot('A20-Google-Play');
    await choose('Change channel for Exxen', 'Phone Bill');
    await button('Save changes').click();
    await present(button(/Phone Bill 1 subscription/, false));
    await page.reload();
    assert.equal((await state()).subscriptions.find(item => item.name === 'Exxen').channel, 'Phone Bill');
  });

  await scenario('Notifications, shared details, scroll, and inherited settings', async ({ choose, page, button, labelOf, nav, present, shot, state }) => {
    await button('Notification Settings').click();
    await shot('A18-1');
    assert.equal(await page.getByRole('switch').count(), 5);
    assert.equal(await page.getByText('No active trial now').count(), 0);
    const settings = button('Save settings');
    await page.setViewportSize({ width: 320, height: 568 });
    await settings.scrollIntoViewIfNeeded();
    const navBox = await page.locator('.bottom-nav').boundingBox();
    assert((await settings.boundingBox()).y + (await settings.boundingBox()).height <= navBox.y);
    assert(await page.locator('main').evaluate(node => node.scrollWidth === node.clientWidth && node.scrollTop > 0));
    await shot('A18-1-small-scroll');
    await page.setViewportSize({ width: 390, height: 844 });
    await button('Customize YouTube reminders').click();
    await shot('A18');
    await choose('Before renewal timing', '5 days before');
    await settings.click();
    const youtubeToggle = page.getByRole('switch', { name: 'YouTube notifications' });
    await youtubeToggle.click();
    await present(page.getByText('Notifications off', { exact: true }));
    await choose('Before renewal timing', '7 days before');
    await settings.click();
    await youtubeToggle.click();
    await present(page.getByText('Custom settings', { exact: true }));
    let saved = await state();
    assert.equal(saved.defaults.renewalDays, 7);
    assert.equal(saved.subscriptions.find(item => item.name === 'YouTube').reminders.renewalDays, 5);
    await button('Customize YouTube reminders').click();
    await button('Reset to default settings').click();
    await settings.click();
    saved = await state();
    assert.equal(saved.subscriptions.find(item => item.name === 'YouTube').reminders, undefined);
    await nav('Home').click();
    await button('Cards Manage payment methods').click();
    await button(/Shared Subscriptions Paid by others 1 subscription/, false).click();
    await present(page.getByText('Paid by Ayşe Yılmaz'));
    await shot('A10-Shared');
    assert.equal(await button('Check statement').count(), 0);
    await button('Manage shared subscriptions').click();
    await present(page.getByRole('dialog', { name: 'Manage shared subscriptions' }));
    await button('Cancel').click();
    await present(page.getByText('Paid by Ayşe Yılmaz'));
  });

  await scenario('Lock screen at the main URL, Skip, and full-width mobile shell', async ({ page, button, heading, state, present, shot }) => {
    await present(heading('9:41'));
    await shot('A17-large');
    await button(/Abonelik Pusulası/, false).first().click();
    await button('Skip').click();
    assert((await state()).onboarded);
    await page.goBack();
    await present(heading('9:41'));
    await button(/Abonelik Pusulası/, false).first().click();
    await present(heading('Home'));
    assert.equal(await page.getByRole('dialog').count(), 0);
    for (const width of [430, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      const shell = await page.locator('.shell').boundingBox();
      assert.equal(shell.width, width);
      assert.equal(shell.x, 0);
      const footer = page.locator('.bottom-nav');
      const before = await footer.boundingBox();
      await button('Exxen Card A').scrollIntoViewIfNeeded();
      assert.deepEqual(await footer.boundingBox(), before);
      assert.equal(before.y + before.height, 844);
      assert(await page.locator('main').evaluate(node => node.scrollWidth === node.clientWidth && node.scrollTop > 0));
    }
  }, { lock: true, viewport: { width: 430, height: 932 } });

  await scenario('Centered 390 px desktop shell', async ({ page, shot }) => {
    const shell = await page.locator('.shell').boundingBox();
    assert.equal(shell.width, 390);
    assert.equal(shell.x, 445);
    assert.equal(await page.locator('main').evaluate(node => node.scrollWidth), 390);
    await shot('Desktop');
  }, { mobile: false, viewport: { width: 1280, height: 900 } });

  await additionalChecks(scenario);
  await subscriptionChecks(scenario);
} finally {
  await browser.close();
  await server.close();
  await writeFile(new URL('./browser-results.json', import.meta.url), JSON.stringify({ browser: 'Chrome / Chromium via Playwright', cases, errors }, null, 2) + '\n');
}
if (cases.some(test => test.result !== 'passed') || errors.length) process.exitCode = 1;
