import assert from 'node:assert/strict';
import { preview } from 'vite';

export async function additionalChecks(scenario) {
  await scenario('Form controls, billing normalization, and small viewport', async ({ choose, page, nav, button, labelOf, present, state }) => {
    await nav('Add').click();
    await button('Not listed? Enter manually', false).click();
    await labelOf('Subscription name').fill('Local demo');
    await labelOf('Amount').fill('120.50');
    await button('Change currency').click();
    await choose('Currency', 'EUR');
    await choose('Billing frequency', 'Yearly');
    await labelOf('Next payment date').fill('2026-12-15');
    await button('Set next payment date as unknown').click();
    await labelOf('Free trial / promo end date').fill('2026-12-31');
    await choose('Purchase channel', 'Phone Bill');
    await page.getByRole('switch', { name: 'Shared subscription' }).click();
    await choose('Paid by', 'Someone else');
    await labelOf('Number of people').fill('4');
    await labelOf('Your share').fill('30.25');
    await labelOf('Payer name').fill('A friend');
    await button(/3 days before/, false).click();
    await choose('Reminder timing', '7 days before');
    assert(await page.locator('main').evaluate(node => node.scrollWidth === node.clientWidth));
    await button('Save subscription').click();
    await present(page.getByRole('status').filter({ hasText: 'Local demo Added' }));
    const sub = (await state()).subscriptions.find(item => item.name === 'Local demo');
    assert.equal(sub.amount, 12050);
    assert.equal(sub.currency, 'EUR');
    assert.equal(sub.billing, 'Yearly');
    assert.equal(sub.next, '');
    assert.equal(sub.trial, '2026-12-31');
    assert.equal(sub.channel, 'Phone Bill');
    assert.deepEqual(sub.shared, { people: 4, share: 3025, paidBy: 'other', payer: 'A friend' });
    assert.equal(sub.reminders.renewalDays, 7);
    await nav('Home').click();
    assert.match(await page.locator('.summary').innerText(), /₺652 \+ €2.52[\s\S]*₺7,824 \+ €30.25/);
  }, { viewport: { width: 320, height: 568 } });

  await scenario('Partial transfer, context-aware statement setup, and card subflows', async ({ choose, page, button, labelOf, present, shot }) => {
    await button('Channels Manage purchase channels').click();
    await shot('A19');
    await button(/Website 3 subscriptions/, false).click();
    await shot('A20');
    await button('Back').click();
    await button('Back').click();
    await button('Cards Manage payment methods').click();
    await button(/Card A 2 subscriptions/, false).click();
    await button('Card settings').click();
    await button('Card changed / renewed').click();
    await choose('Move Exxen to', 'Papara');
    await choose('Move Disney+ to', 'Papara');
    await labelOf('Mark Exxen as done').check();
    await button('Save changes').click();
    await present(button(/Card A 1 subscription.*₺239/, false));
    await present(button(/Papara 2 subscriptions.*₺319/, false));
    await button(/Papara 2 subscriptions/, false).click();
    await button('Check statement').click();
    await present(page.getByText('Papara', { exact: true }));
    assert.equal(await labelOf('Select payment method').count(), 0);
    await choose('Select month', 'November');
    await page.getByRole('radio', { name: /^Manual/ }).check();
    await shot('A13-Manual-Card-context');
    await button('Continue').click();
    await present(page.getByRole('heading', { name: 'Papara · November' }));
  });

  await scenario('Cancellation guides follow the billed channel and shared Netflix ownership', async ({ choose, page, nav, button, labelOf, present, state }) => {
    const detail = name => page.locator('.sub-card').filter({ has: page.getByText(name, { exact: true }) }).getByRole('button').first().click();
    const target = name => page.getByRole('link', { name, exact: true }).getAttribute('href');
    const support = () => page.getByRole('link', { name: /Contact support/ }).getAttribute('href');
    const checkGuide = async (where, label, url, help) => {
      await present(page.getByText(where, { exact: true }));
      assert.equal(await target(label), url);
      assert.equal(await support(), help);
    };
    const backToList = async () => {
      await button('Back').click();
      await present(button('Edit'));
      await button('Back').click();
      await present(page.getByRole('heading', { name: 'Subscriptions', exact: true }));
    };
    await button('Subscriptions Manage your subscriptions').click();
    for (const [name, where, label, url, help] of [
      ['Exxen', 'exxen.com (website)', 'Open cancel page', 'https://www.exxen.com/tr', 'https://yardim-exxen.ortusdesk.com/'],
      ['Disney+', 'disneyplus.com (website)', 'Open cancel page', 'https://www.disneyplus.com/account', 'https://help.disneyplus.com/tr/contact-us'],
      ['Spotify', 'Apple Account (App Store)', 'Open Apple Subscriptions', 'https://account.apple.com/account/manage/section/subscriptions', 'https://getsupport.apple.com/'],
      ['Netflix', 'Netflix account owner', 'Open Netflix sharing help', 'https://help.netflix.com/tr/node/123279', 'https://help.netflix.com/tr/contactus'],
    ]) {
      await detail(name);
      await button('How to cancel').click();
      await checkGuide(where, label, url, help);
      if (name === 'Netflix') {
        const notice = page.locator('.cancel-notice');
        const payer = (await state()).subscriptions.find(item => item.name === name).shared.payer;
        assert((await notice.innerText()).includes(payer));
        assert((await notice.boundingBox()).y < (await page.locator('.steps').boundingBox()).y);
      }
      await backToList();
    }

    await detail('YouTube');
    await button('Edit').click();
    await choose('Purchase channel', 'Google Play');
    await button('Save changes').click();
    await button('How to cancel').click();
    await checkGuide('Google Play Subscriptions', 'Open Google Play Subscriptions', 'https://play.google.com/store/account/subscriptions', 'https://support.google.com/googleplay/gethelp');
    assert.equal(await page.getByRole('link', { name: 'Open cancel page' }).count(), 0);
    assert.deepEqual((await state()).subscriptions.find(item => item.name === 'YouTube').method, 'Papara');

    await nav('Add').click();
    await button('iCloud').click();
    await labelOf('Amount').fill('25');
    await button('Save subscription').click();
    await detail('iCloud');
    await button('How to cancel').click();
    await checkGuide('Apple Account (iCloud+)', 'Open Apple instructions', 'https://support.apple.com/tr-tr/108318', 'https://getsupport.apple.com/');
  });

  await scenario('Production build loads and runs without development reset', async ({ page, button, present }) => {
    const production = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
    try {
      await page.goto(production.resolvedUrls.local[0] + '?demo=post-g1');
      await present(page.getByRole('heading', { name: '9:41' }));
      await button(/Abonelik Pusulas/, false).first().click();
      await button('Skip').click();
      await present(page.getByRole('heading', { name: 'Your Subscriptions (4)' }));
      await page.getByRole('navigation').getByRole('button', { name: 'Statement' }).click();
      await present(page.getByRole('heading', { name: 'Statement check' }));
      assert(await button('Continue').isDisabled());
    } finally { await new Promise((resolve, reject) => production.httpServer.close(error => error ? reject(error) : resolve())); }
  }, { mobile: false });
}
