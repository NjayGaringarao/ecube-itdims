import { test, expect } from "@playwright/test";

test('available device cards show type counts and only unbundled inventory devices', async ({ page }) => {
  await page.goto('/dashboard');
  const section = page.getByRole('region', { name: 'Available devices', exact: true });
  await expect(section.getByRole('button')).toHaveCount(11);
  await section.getByRole('button', { name: 'Machine: 2 available devices', exact: true }).click();
  const machines = page.getByRole('dialog', { name: 'Machine', exact: true });
  await expect(machines.getByText('M-0012 Hailan X6', { exact: true })).toBeVisible();
  await expect(machines.getByText('M-0013 Dell OptiPlex 7010', { exact: true })).toBeVisible();
  await expect(machines.getByText(/M-0014/)).toHaveCount(0);
  const search = machines.getByRole('searchbox', { name: 'Search available devices' });
  for (const query of ['m-0013', 'DELL', '7010', 'DL-7010-0013']) {
    await search.fill(query);
    await expect(machines.getByText('M-0013 Dell OptiPlex 7010', { exact: true })).toBeVisible();
    await expect(machines.getByText('M-0012 Hailan X6', { exact: true })).toHaveCount(0);
  }
  await search.fill('no such device');
  await expect(machines.getByText('No matching devices', { exact: true })).toBeVisible();
  await search.fill('');
  await expect(machines.getByText('M-0012 Hailan X6', { exact: true })).toBeVisible();
  await search.fill('Dell');
  await machines.getByRole('button', { name: 'Close', exact: true }).click();
  await section.getByRole('button', { name: 'Headset: 1 available devices', exact: true }).click();
  const headsets = page.getByRole('dialog', { name: 'Headset', exact: true });
  await expect(headsets.getByRole('searchbox')).toHaveValue('');
  await expect(headsets.getByText('H-0025 Logitech H390', { exact: true })).toBeVisible();
  await expect(headsets.getByText(/H-0026/)).toHaveCount(0);
});

test('zero-count device types remain pressable and show an empty dialog', async ({ page }) => {
  await page.goto('/dashboard');
  const card = page.getByRole('button', { name: 'Switch: 0 available devices', exact: true });
  await expect(card).toBeEnabled();
  await card.focus(); await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Switch', exact: true });
  await expect(dialog.getByText('No available devices', { exact: true })).toBeVisible();
  await expect(dialog.getByText(/SW-0001/)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(card).toBeFocused();
});
