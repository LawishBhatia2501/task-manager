import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const password = randomUUID();
const button = (page, name) => page.getByRole('button', { name, exact: true });
const field = (page, name) => page.getByLabel(name, { exact: true });
async function fit(page) {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
}
test('admin and member complete a shared task and removal revokes access', async ({
  page,
  request,
  browser,
}) => {
  const email = 'rae@example.org';
  const signup = await request.post('/api/auth/register', {
    data: { name: 'Rae Park', email, password },
  });
  expect(signup.status()).toBe(201);
  await page.goto('/register');
  await field(page, 'Full name').fill('Alex Morgan');
  await field(page, 'Email address').fill('alex@example.org');
  await field(page, 'Password').fill(password);
  await button(page, 'Create account').click();
  await page.locator('header.top').getByText('New project').click();
  await field(page, 'Project name').fill('Launch');
  await page.getByRole('dialog').getByText('Create project').click();
  await button(page, 'Add member').click();
  await field(page, 'Email address').fill(email);
  await page.getByRole('dialog').getByText('Add member').click();
  await expect(button(page, 'Remove Rae Park')).toBeVisible();
  await button(page, 'New task').click();
  await field(page, 'Task title').fill('First draft');
  await page.getByRole('combobox', { name: 'Assignee' }).selectOption({ index: 2 });
  await button(page, 'Create task').click();
  await button(page, 'Edit First draft').click();
  await field(page, 'Task title').fill('Review copy');
  await button(page, 'Save changes').click();
  await button(page, 'Board').click();
  await expect(page.locator('.card')).toContainText('Review copy');
  const member = await browser.newPage({ viewport: { width: 375, height: 812 } });
  await member.goto('/login');
  await field(member, 'Email address').fill(email);
  await field(member, 'Password').fill('incorrect');
  await button(member, 'Sign in').click();
  await expect(member.getByRole('alert')).toContainText('Invalid credentials');
  await field(member, 'Password').fill(password);
  await button(member, 'Sign in').click();
  await field(member, 'Status for Review copy').selectOption('In Progress');
  await expect(member.locator('.notice')).toBeVisible();
  await fit(member);
  await button(member, 'Open navigation').click();
  await member.getByRole('link', { name: 'My tasks' }).click();
  await field(member, 'Status for Review copy').selectOption('Done');
  await expect(member.locator('.notice')).toContainText('Done');
  await expect(button(member, 'Delete Review copy')).toHaveCount(0);
  await fit(member);
  await page.reload();
  await expect(field(page, 'Status for Review copy')).toHaveValue('Done');
  await button(page, 'Remove Rae Park').click();
  await button(page, 'Remove member').click();
  await expect(page.locator('.person')).toContainText('Unassigned');
  await member.reload();
  await expect(member.getByText('No tasks yet')).toBeVisible();
  await member.close();
  await button(page, 'Delete Review copy').click();
  await button(page, 'Delete task').click();
  await expect(page.getByText('No tasks yet')).toBeVisible();
  await button(page, 'Sign out').click();
  await expect(button(page, 'Sign in')).toBeVisible();
});
