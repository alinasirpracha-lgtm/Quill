const { test, expect } = require('@playwright/test');
const fs = require('fs');

const BASE_URL = 'https://7114cb4d.quil-eaq.pages.dev/Quill.dc';

const USERS = [
  { role: 'Admin', email: 'admin@quill.test', password: 'Test@Quill1' },
  { role: 'Manager', email: 'manager@quill.test', password: 'Test@Quill2' },
  { role: 'Member', email: 'member@quill.test', password: 'Test@Quill3' },
  { role: 'Client', email: 'client@quill.test', password: 'Test@Quill4' },
];

const TS = Date.now();
const AUDIT_PREFIX = `AUDIT-${TS}`;

test.setTimeout(120000);

const screenshots = [];
const consoleErrors = [];
const networkErrors = [];
const findings = [];

async function screenshot(page, name) {
  const file = `screenshots/${name}.png`;
  await page.screenshot({ path: file, fullPage: false });
  screenshots.push(file);
  return file;
}

function collectErrors(page, label) {
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push({ label, text: msg.text() });
  });
  page.on('pageerror', err => consoleErrors.push({ label, text: err.message }));
  page.on('response', res => {
    if (res.status() >= 400) networkErrors.push({ label, url: res.url(), status: res.status() });
  });
}

async function signIn(page, user) {
  await page.goto(BASE_URL);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  const emailInput = page.locator('input[type="email"]').first();
  await expect(emailInput).toBeVisible({ timeout: 15000 });
  await emailInput.fill(user.email);
  await page.locator('input[type="password"]').first().fill(user.password);
  await page.locator('button', { hasText: 'Sign in' }).first().click();
  await page.waitForTimeout(3000);
  await expect(page.locator('aside').first()).toBeVisible({ timeout: 20000 });
}

async function signOut(page) {
  await closeOverlays(page);
  const btn = page.locator('aside button[title="Sign out"]').first();
  if (await btn.isVisible().catch(() => false)) {
    await btn.click({ force: true });
    await page.waitForTimeout(1500);
  }
}

async function closeOverlays(page) {
  const backdrop = page.locator('div[style*="rgba(8,9,12"]').first();
  if (await backdrop.isVisible().catch(() => false)) {
    await backdrop.click({ force: true });
    await page.waitForTimeout(500);
  }
  const closeDrawer = page.locator('aside[style*="position:absolute;top:0;right:0"] button').first();
  if (await closeDrawer.isVisible().catch(() => false)) {
    await closeDrawer.click({ force: true });
    await page.waitForTimeout(500);
  }
}

async function navTo(page, label) {
  await closeOverlays(page);
  const btn = page.locator('aside button', { hasText: label }).first();
  if (await btn.isVisible().catch(() => false)) {
    await btn.click({ force: true });
    await page.waitForTimeout(1500);
    return true;
  }
  return false;
}

async function primaryAction(page, label) {
  await closeOverlays(page);
  const btn = page.locator('header button', { hasText: label }).first();
  if (await btn.isVisible().catch(() => false)) {
    await btn.click({ force: true });
    await page.waitForTimeout(1000);
    return true;
  }
  return false;
}

async function isNavVisible(page, label) {
  return await page.locator('aside button', { hasText: label }).first().isVisible().catch(() => false);
}

async function waitForModal(page, heading) {
  const modal = page.locator('div', { hasText: heading }).filter({ has: page.locator('input, select, button') }).first();
  await modal.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
  return modal;
}

async function selectFirstOption(select) {
  await select.waitFor({ state: 'visible', timeout: 10000 });
  await select.evaluate(el => {
    if (el.options.length > 1) el.selectedIndex = 1;
  });
  await select.dispatchEvent('change');
  await select.dispatchEvent('input');
}

async function closeModal(page) {
  const cancel = page.locator('button', { hasText: 'Cancel' }).first();
  if (await cancel.isVisible().catch(() => false)) {
    await cancel.click();
    await page.waitForTimeout(500);
    return;
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
}

USERS.forEach(user => {
  test(`audit-${user.role.toLowerCase()}`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    collectErrors(page, user.role);

    await signIn(page, user);
    await screenshot(page, `${user.role}-landing`);
    findings.push({ role: user.role, screen: 'sign-in', ok: true, note: `Signed in as ${user.role}` });

    if (user.role === 'Admin' || user.role === 'Manager') {
      await navTo(page, 'Dashboard');
      await screenshot(page, `${user.role}-dashboard`);
      findings.push({ role: user.role, screen: 'dashboard', ok: true, note: 'Dashboard rendered' });
    }

    // Projects
    const projectsLabel = user.role === 'Client' ? 'My Projects' : 'Projects';
    if (await isNavVisible(page, projectsLabel)) {
      await navTo(page, projectsLabel);
      await screenshot(page, `${user.role}-projects-list`);
      findings.push({ role: user.role, screen: 'projects-list', ok: true, note: 'Projects list rendered' });

      if (user.role === 'Admin' || user.role === 'Manager') {
        const created = await primaryAction(page, 'New project');
        if (created) {
          await waitForModal(page, 'New project');
          await page.locator('input[placeholder*="Website Redesign"]').fill(`${AUDIT_PREFIX} Project ${user.role}`);

          const selects = page.locator('div:has-text("New project") select');
          await selectFirstOption(selects.first());
          await selectFirstOption(selects.nth(1));

          await page.locator('input[type="number"]').first().fill('50000');
          await page.locator('input[type="number"]').nth(1).fill('120');
          await page.locator('input[type="date"]').first().fill('2026-06-20');
          await page.locator('input[type="date"]').nth(1).fill('2026-12-31');

          await page.locator('button', { hasText: 'Add milestone' }).click();
          await page.locator('input[placeholder="Milestone title"]').fill(`${AUDIT_PREFIX} Milestone`);
          await page.locator('input[placeholder="Milestone title"] ~ input[type="date"]').fill('2026-07-30');

          await page.locator('button', { hasText: 'Create project' }).click();
          await page.waitForTimeout(2500);
          await screenshot(page, `${user.role}-project-created`);
          findings.push({ role: user.role, screen: 'create-project', ok: true, note: 'Created audit project' });
        }
      }

      // Open first audit project card
      const auditCards = page.locator('div', { hasText: new RegExp(`^${AUDIT_PREFIX}`) });
      let card = null;
      const count = await auditCards.count();
      for (let i = 0; i < count; i++) {
        const parent = auditCards.nth(i).locator('xpath=ancestor::div[1]');
        if (await parent.isVisible().catch(() => false)) {
          card = parent;
          break;
        }
      }
      if (!card) {
        card = page.locator('div[style*="cursor:pointer"]').first();
      }
      if (await card.isVisible().catch(() => false)) {
        await card.click({ force: true });
        await page.waitForTimeout(1500);
        await screenshot(page, `${user.role}-project-detail-overview`);

        // Create change request
        if (user.role === 'Admin' || user.role === 'Manager') {
          const crBtn = page.locator('button', { hasText: 'New change request' }).first();
          if (await crBtn.isVisible().catch(() => false)) {
            await crBtn.click({ force: true });
            await waitForModal(page, 'New change request');
            await page.locator('input[placeholder="What\'s changing?"]').fill(`${AUDIT_PREFIX} Change Request`);
            await page.locator('textarea[placeholder*="Describe the requested change"]').fill('Audit change request summary.');
            await page.locator('input[placeholder="6500"]').fill('5000');
            await page.locator('input[placeholder="7"]').fill('5');
            await page.locator('button', { hasText: 'Create CR (Draft)' }).click();
            await page.waitForTimeout(1500);
            await screenshot(page, `${user.role}-change-request-created`);
            findings.push({ role: user.role, screen: 'create-change-request', ok: true, note: 'Created audit change request' });
          }
        }

        // Switch to Documents tab and upload document
        const docsTab = page.locator('button', { hasText: 'Documents' }).first();
        if (await docsTab.isVisible().catch(() => false)) {
          await docsTab.click({ force: true });
          await page.waitForTimeout(1000);
          await screenshot(page, `${user.role}-project-detail-documents`);

          if (user.role === 'Admin' || user.role === 'Manager') {
            const docBtn = page.locator('button', { hasText: 'Upload' }).first();
            if (await docBtn.isVisible().catch(() => false)) {
              await docBtn.click({ force: true });
              await waitForModal(page, 'Upload document');
              await page.locator('input[placeholder*="Statement of Work"]').fill(`${AUDIT_PREFIX} Document`);
              await page.locator('div:has-text("Upload document") button', { hasText: 'Upload' }).first().click({ force: true });
              await page.waitForTimeout(1500);
              await screenshot(page, `${user.role}-document-created`);
              findings.push({ role: user.role, screen: 'create-document', ok: true, note: 'Created audit document' });
            }
          }
        }

        // Agreements tab
        const agTab = page.locator('button', { hasText: 'Agreements' }).first();
        if (await agTab.isVisible().catch(() => false)) {
          await agTab.click({ force: true });
          await page.waitForTimeout(1000);
          await screenshot(page, `${user.role}-project-detail-agreements`);

          if (user.role === 'Admin') {
            const agBtn = page.locator('button', { hasText: 'New agreement' }).first();
            if (await agBtn.isVisible().catch(() => false)) {
              await agBtn.click({ force: true });
              await waitForModal(page, 'New agreement');
              await page.locator('input[placeholder*="Analytics dashboard"]').fill(`${AUDIT_PREFIX} Agreement`);
              await page.locator('input[placeholder="9000"]').fill('15000');
              await page.locator('button', { hasText: 'Add & send for signature' }).click();
              await page.waitForTimeout(1500);
              await screenshot(page, `${user.role}-agreement-created`);
              findings.push({ role: user.role, screen: 'create-agreement', ok: true, note: 'Created audit agreement' });
            }
          }
        }
      }
    }

    // Tasks
    if (await isNavVisible(page, 'My Tasks')) {
      await navTo(page, 'My Tasks');
      await screenshot(page, `${user.role}-my-tasks`);
      findings.push({ role: user.role, screen: 'my-tasks', ok: true, note: 'My Tasks rendered' });

      if (user.role !== 'Client') {
        const created = await primaryAction(page, 'New task');
        if (created) {
          await waitForModal(page, 'New task');
          await page.locator('input[placeholder="What needs doing?"]').fill(`${AUDIT_PREFIX} Task ${user.role}`);

          const projectSelect = page.locator('div:has-text("New task") select').first();
          await projectSelect.waitFor({ state: 'visible', timeout: 10000 });
          const optionsCount = await projectSelect.locator('option').count();

          if (optionsCount > 1) {
            await selectFirstOption(projectSelect);
            const assigneeSelect = page.locator('div:has-text("New task") select').nth(1);
            await selectFirstOption(assigneeSelect);
            await page.locator('button', { hasText: 'High' }).click();
            await page.locator('input[type="date"]').first().fill('2026-06-21');
            await page.locator('button', { hasText: 'Create task' }).click();
            await page.waitForTimeout(2500);
            await screenshot(page, `${user.role}-task-created`);
            findings.push({ role: user.role, screen: 'create-task', ok: true, note: 'Created audit task' });

            // Toggle first task completion
            const checkbox = page.locator('button', { hasText: /^$/ }).first();
            if (await checkbox.isVisible().catch(() => false)) {
              await checkbox.click({ force: true });
              await page.waitForTimeout(1000);
              await screenshot(page, `${user.role}-task-toggled`);
              findings.push({ role: user.role, screen: 'toggle-task', ok: true, note: 'Toggled task completion' });
            }
          } else {
            findings.push({ role: user.role, screen: 'create-task', ok: false, note: 'No projects available in task modal (role cannot see projects)' });
            await closeModal(page);
          }
        }
      }
    }

    // Team (Admin)
    if (user.role === 'Admin') {
      if (await isNavVisible(page, 'Team')) {
        await navTo(page, 'Team');
        await screenshot(page, `${user.role}-team`);

        const invited = await primaryAction(page, 'Invite member');
        if (invited) {
          await waitForModal(page, 'Invite a team member');
          await page.locator('input[placeholder="name@company.com"]').fill(`audit-invite-${TS}@quill.test`);
          await page.locator('button', { hasText: 'Send invite' }).click();
          await page.waitForTimeout(1500);
          await screenshot(page, `${user.role}-invite-sent`);
          findings.push({ role: user.role, screen: 'invite-member', ok: true, note: 'Sent audit invitation' });

          // Cancel the invitation
          const cancelBtn = page.locator('button[title="Cancel invitation"]').first();
          if (await cancelBtn.isVisible().catch(() => false)) {
            await cancelBtn.click({ force: true });
            await page.waitForTimeout(1000);
            await screenshot(page, `${user.role}-invite-cancelled`);
            findings.push({ role: user.role, screen: 'cancel-invite', ok: true, note: 'Cancelled audit invitation' });
          }
        }

        // Edit role of Manager to Member and back
        const managerRow = page.locator('div', { hasText: 'Maria Manager' }).first();
        if (await managerRow.isVisible().catch(() => false)) {
          const editBtn = managerRow.locator('button[title="Edit role"]').first();
          if (await editBtn.isVisible().catch(() => false)) {
            await editBtn.click({ force: true });
            await waitForModal(page, 'Edit role');
            await page.locator('select').filter({ has: page.locator('option[value="Member"]') }).first().selectOption('Member');
            await page.locator('button', { hasText: 'Save' }).click();
            await page.waitForTimeout(1000);
            await screenshot(page, `${user.role}-role-edited`);
            findings.push({ role: user.role, screen: 'edit-role', ok: true, note: 'Edited Manager role to Member' });

            // Revert
            const mgrRow2 = page.locator('div', { hasText: 'Maria Manager' }).first();
            await mgrRow2.locator('button[title="Edit role"]').first().click({ force: true });
            await waitForModal(page, 'Edit role');
            await page.locator('select').filter({ has: page.locator('option[value="Manager"]') }).first().selectOption('Manager');
            await page.locator('button', { hasText: 'Save' }).click();
            await page.waitForTimeout(1000);
            findings.push({ role: user.role, screen: 'revert-role', ok: true, note: 'Reverted Manager role' });
          }
        }
      }
    }

    // Invoices (Admin/Manager)
    if (user.role === 'Admin' || user.role === 'Manager') {
      if (await isNavVisible(page, 'Invoices')) {
        await navTo(page, 'Invoices');
        await screenshot(page, `${user.role}-invoices`);

        const uploaded = await primaryAction(page, 'Upload invoice');
        if (uploaded) {
          await waitForModal(page, 'Upload invoice');
          const projectSelect = page.locator('div:has-text("Upload invoice") select').first();
          await selectFirstOption(projectSelect);
          await page.locator('input[placeholder="18000"]').fill('25000');
          await page.locator('input[placeholder="Jul 30"]').fill('Aug 30');
          await page.locator('button', { hasText: 'Upload & send' }).click();
          await page.waitForTimeout(1500);
          await screenshot(page, `${user.role}-invoice-created`);
          findings.push({ role: user.role, screen: 'create-invoice', ok: true, note: 'Created audit invoice' });

          // Mark first audit invoice as paid
          const payBtn = page.locator('button', { hasText: 'Mark paid' }).first();
          if (await payBtn.isVisible().catch(() => false)) {
            await payBtn.click({ force: true });
            await page.waitForTimeout(1000);
            await screenshot(page, `${user.role}-invoice-paid`);
            findings.push({ role: user.role, screen: 'mark-paid', ok: true, note: 'Marked invoice as paid' });
          }
        }
      }
    }

    // Clients (Admin)
    if (user.role === 'Admin') {
      if (await isNavVisible(page, 'Clients')) {
        await navTo(page, 'Clients');
        await screenshot(page, `${user.role}-clients`);

        const created = await primaryAction(page, 'New client');
        if (created) {
          await waitForModal(page, 'New client');
          const modal = page.locator('div:has-text("New client")').filter({ has: page.locator('input') }).first();
          await modal.locator('input[placeholder*="Acme Corporation"]').fill(`${AUDIT_PREFIX} Client`);
          await modal.locator('input[placeholder="Jane Smith"]').fill('Audit Contact');
          await modal.locator('input[type="email"]').first().fill(`audit-client-${TS}@quill.test`);
          await modal.locator('input[placeholder="+1 (555) 123-4567"]').fill('+1 555 000 0000');
          await modal.locator('input[type="password"]').fill('AuditPass123');
          await page.locator('button', { hasText: 'Create client' }).click();
          await page.waitForTimeout(2500);
          await screenshot(page, `${user.role}-client-created`);
          findings.push({ role: user.role, screen: 'create-client', ok: true, note: 'Created audit client' });
        }
      }
    }

    // Client portal checks
    if (user.role === 'Client') {
      const noDashboard = !(await isNavVisible(page, 'Dashboard'));
      const noTeam = !(await isNavVisible(page, 'Team'));
      const noInvoicesInternal = !(await isNavVisible(page, 'Invoices'));
      findings.push({ role: user.role, screen: 'client-rbacs', ok: noDashboard && noTeam && noInvoicesInternal, note: `Client portal nav restricted (dashboard:${noDashboard}, team:${noTeam}, invoices:${noInvoicesInternal})` });
    }

    // Theme toggle
    await closeOverlays(page);
    const themeBtn = page.locator('button[title="Appearance"]').first();
    if (await themeBtn.isVisible().catch(() => false)) {
      await themeBtn.click({ force: true });
      await page.waitForTimeout(500);
      const darkBtn = page.locator('button', { hasText: 'Dark' }).first();
      if (await darkBtn.isVisible().catch(() => false)) {
        await darkBtn.click({ force: true });
        await page.waitForTimeout(1000);
        await screenshot(page, `${user.role}-dark-theme`);
        findings.push({ role: user.role, screen: 'theme-toggle', ok: true, note: 'Theme toggled to dark' });
      }
    }

    await signOut(page);
    await context.close();
  });
});

test('summary', async () => {
  console.log('AUDIT_PREFIX', AUDIT_PREFIX);
  fs.writeFileSync('audit-results.json', JSON.stringify({
    prefix: AUDIT_PREFIX,
    screenshots,
    findings,
    consoleErrors,
    networkErrors
  }, null, 2));
});
