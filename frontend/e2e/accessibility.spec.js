import { test, expect } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

async function audit(page) {
  await page.evaluate(() => document.fonts.ready);
  const { violations } = await new AxeBuilder({ page }).analyze();
  const findings = violations.flatMap((rule) =>
    rule.nodes.map((node) => ({
      rule: rule.id,
      target: node.target,
      reason: node.failureSummary,
    })),
  );
  expect(findings).toEqual([]);
}

for (const width of [1366, 375]) {
  test('guest account and demo navigation accessibility at ' + width + ' px', async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await page.route('**/api/auth/me', (route) =>
      route.fulfill({ status: 401, json: { success: false } }),
    );
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await audit(page);
    await page.getByRole('button', { name: 'Create an account' }).click();
    await expect(page.getByLabel('Confirm password')).toBeVisible();
    await audit(page);
    await page.getByRole('button', { name: 'Explore the demo' }).click();
    await expect(page.getByRole('heading', { name: 'My habits' })).toBeVisible();
    await expect(
      page.getByRole('link', { name: width < 801 ? /Profile/ : /Profile.*Alex Rivera.*@alex/ }),
    ).toBeVisible();
    await audit(page);
    await page.getByRole('navigation').getByRole('link', { name: 'Insights' }).click();
    await expect(page.getByRole('heading', { name: 'Momentum constellation' })).toBeVisible();
    await audit(page);
  });
}
