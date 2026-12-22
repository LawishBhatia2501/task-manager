import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

test('dashboard, project board and search work across screen sizes', async ({ page, request }) => {
  const password = randomUUID();
  const email = 'maya@example.org';
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const create = async (path, data, token, method = 'POST') => {
    const response = await request.fetch('/api/' + path, {
      method,
      data,
      headers: token ? { Authorization: 'Bearer ' + token } : {},
    });
    expect(response.ok()).toBeTruthy();
    return response.json();
  };
  const { token, user } = await create('auth/register', { name: 'Maya Chen', email, password });
  const team = [user];
  for (const name of ['Leo Santos', 'Nina Patel']) {
    const { user } = await create('auth/register', {
      name,
      email: name.split(' ')[0] + '@example.org',
      password,
    });
    team.push(user);
  }
  for (const [i, name] of ['Design system', 'Mobile app', 'Website launch'].entries()) {
    const { project } = await create('projects', { name }, token);
    for (const m of team.slice(1))
      await create('projects/' + project.id + '/members', { userEmail: m.email }, token);
    const titles = [
      ['Audit color contrast', 'Align button states', 'Publish icon set', 'Document spacing'],
      ['Review onboarding flow', 'Test offline sync', 'Polish empty states', 'Map user journeys'],
      [
        'Finalize landing page',
        'Review product copy',
        'Check mobile layouts',
        'Connect analytics',
        'Prepare release notes',
        'Update pricing table',
      ],
    ][i];
    for (const [j, title] of titles.entries()) {
      const day = new Date();
      day.setUTCDate(day.getUTCDate() + [4, 1, -1][i] + j * 3);
      const { task } = await create(
        'tasks',
        {
          title,
          projectId: project.id,
          assigneeId: team[j % 3].id,
          priority: ['High', 'Medium', 'Low'][j % 3],
          dueDate: day.toISOString().slice(0, 10),
        },
        token
      );
      if (j !== 1 && j !== 4)
        await create(
          'tasks/' + task.id + '/status',
          { status: j === 0 ? 'In Progress' : 'Done' },
          token,
          'PUT'
        );
    }
  }
  const capture = async (name, width, height) => {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (process.env.SCREENSHOTS)
      await page.screenshot({ path: '../docs/' + name + '.png', fullPage: true });
  };
  await page.goto('/login');
  await capture('login', 1440, 900);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.locator('.stat').first()).toContainText('14');
  await capture('dashboard', 1440, 900);
  await capture('mobile', 390, 810);
  await page.setViewportSize({ width: 1360, height: 850 });
  await page.locator('nav').getByText('Website launch').click();
  await page.getByRole('button', { name: 'Board' }).click();
  await expect(page.locator('.card')).toHaveCount(6);
  await capture('board', 1360, 850);
  await page.getByLabel('Search tasks').fill('analytics');
  await expect(page.locator('.card')).toHaveCount(1);
  await page.getByLabel('Filter by status').selectOption('To Do');
  await expect(page.getByText('No matching tasks')).toBeVisible();
  expect(errors).toEqual([]);
});
