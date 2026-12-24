import { expect, test } from '@playwright/test';
import { randomBytes } from 'node:crypto';

const button = (page, name) => page.getByRole('button', { name, exact: true });
const nav = (page, name) => page.getByRole('navigation').getByRole('link', { name, exact: true });
const visible = (page, name) =>
  expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
async function signup(page) {
  const username = 'test_' + randomBytes(5).toString('hex');
  const email = username + '@example.test';
  const password = randomBytes(12).toString('hex');
  await page.goto('/');
  await button(page, 'Create an account').click();
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Email address').fill(email);
  await page.locator('input[name=password]').fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await button(page, 'Create account').click();
  await visible(page, 'Hello, ' + username);
  return { username, email, password };
}

async function create(page, name) {
  await page.getByRole('link', { name: 'New habit' }).first().click();
  await page.getByLabel('Habit name').fill(name);
  await button(page, 'Create habit').click();
  await visible(page, name);
}

async function closeAccount(page, user) {
  await page.getByRole('link', { name: 'Profile' }).click();
  await button(page, 'Delete account').click();
  await page.getByLabel('Current password').fill(user.password);
  await button(page, 'Delete permanently').click();
  await visible(page, 'Welcome back');
}

test('account, habit edits, durable check-in, undo, archive, restore and sign-in', async ({
  page,
}) => {
  const user = await signup(page);
  await create(page, 'Sketch');
  await button(page, 'Check in Sketch').click();
  await expect(button(page, 'Undo Sketch')).toBeVisible();
  await page.reload();
  await expect(button(page, 'Undo Sketch')).toBeVisible();
  await nav(page, 'History').click();
  await expect(page.locator('.day-readout')).toContainText('1 check-in');
  await nav(page, 'Insights').click();
  await visible(page, '1 of 1 targets met');
  await page.getByRole('link', { name: 'Sketch · 1 day', exact: true }).focus();
  await page.keyboard.press('Enter');
  await visible(page, 'Sketch');
  await button(page, 'Undo today').click();
  await expect(button(page, 'Check in today')).toBeVisible();
  await button(page, 'Edit habit').click();
  await page.getByLabel('Habit name').fill('Draw');
  await button(page, 'Save changes').click();
  await visible(page, 'Draw');
  await button(page, 'Archive habit').click();
  await button(page, 'Archive').click();
  await button(page, 'Restore habit').click();
  await expect(button(page, 'Check in today')).toBeVisible();
  await page.getByRole('link', { name: 'Profile' }).click();
  await page.getByLabel('Display name').fill('Local tester');
  await button(page, 'Save profile').click();
  await expect(page.getByRole('status')).toContainText('Profile saved');
  await button(page, 'Sign out').first().click();
  await visible(page, 'Welcome back');
  await page.getByLabel('Email address').fill(user.email);
  await page.locator('input[name=password]').fill(user.password);
  await button(page, 'Sign in').click();
  await visible(page, 'Hello, Local');
  await closeAccount(page, user);
});

test('partner opt-in, private logs and link revocation across two sessions', async ({
  page,
  browser,
}) => {
  const other = await browser.newPage({
    baseURL: 'http://127.0.0.1:46172',
    timezoneId: 'Asia/Kolkata',
  });
  const a = await signup(page),
    b = await signup(other);
  await create(page, 'Daily walk');
  await nav(page, 'Partners').click();
  await button(page, 'Find a partner').click();
  await page.getByLabel('Username').fill(b.username);
  await button(page, 'Search').click();
  await button(page, 'Send request').click();
  await expect(page.getByText('@' + b.username + ' · Sent')).toBeVisible();
  await nav(other, 'Partners').click();
  await button(other, 'Accept').click();
  await expect(other.getByRole('button', { name: new RegExp(a.username) })).toBeVisible();
  await button(page, 'Refresh').click();
  await page.getByRole('button', { name: new RegExp(b.username) }).click();
  await page.getByLabel('Choose a habit').selectOption({ label: 'Daily walk' });
  await button(page, 'Share habit').click();
  await expect(button(page, 'Stop sharing')).toBeVisible();
  await button(other, 'Refresh').click();
  await other.getByRole('link', { name: /Daily walk/ }).click();
  const shared = other.url();
  await button(other, 'Check in today').click();
  await expect(button(other, 'Undo today')).toBeVisible();
  await button(page, 'Stop sharing').click();
  await expect(button(page, 'Stop sharing')).toHaveCount(0);
  await other.goto(shared);
  await expect(other.getByRole('alert')).toContainText('Habit unavailable');
  await button(page, 'Close dialog').click();
  await nav(page, 'Today').click();
  await expect(button(page, 'Check in Daily walk')).toBeVisible();
  await closeAccount(page, a);
  await closeAccount(other, b);
  await other.close();
});

test('mobile tour works offline and never writes to the API', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const writes = [];
  await page.route('**/api/**', (route) => {
    if (route.request().method() !== 'GET') writes.push(route.request().method());
    return route.fulfill({ status: 503, json: { success: false } });
  });
  await page.goto('/');
  await button(page, 'Explore the demo').click();
  await visible(page, 'Hello, Alex');
  await create(page, 'Demo only');
  await button(page, 'Check in Demo only').click();
  await expect(button(page, 'Undo Demo only')).toBeVisible();
  await page.reload();
  await expect(button(page, 'Undo Demo only')).toBeVisible();
  for (const section of ['Insights', 'History', 'Partners', 'Today']) {
    await nav(page, section).click();
    await visible(page, section === 'Today' ? 'Hello, Alex' : section);
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(375);
  }
  await button(page, 'Exit demo').last().click();
  await visible(page, 'Welcome back');
  await button(page, 'Explore the demo').click();
  await visible(page, 'My habits');
  await expect(page.getByText('Demo only')).toHaveCount(0);
  expect(writes).toEqual([]);
});
