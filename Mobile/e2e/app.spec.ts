import { expect, test } from '@playwright/test';

test('opens the user onboarding screen', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveURL(/\/onboarding$/);

  await expect(page.getByRole('heading', { name: 'TripPlanner', exact: true })).toBeVisible();

  await expect(page.getByRole('heading', { name: "Let's get started!" })).toBeVisible();

  await expect(page.getByRole('textbox', { name: 'Your name' })).toBeVisible();
});
