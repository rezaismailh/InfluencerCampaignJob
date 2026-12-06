import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const ARTIFACTS = '/opt/cursor/artifacts';
mkdirSync(ARTIFACTS, { recursive: true });

const AGENTS = {
  instagram: 'Mozilla/5.0 (Linux; Android 10; SM-G973F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/86.0.4240.198 Mobile Safari/537.36 Instagram 209.0.0.21.119 Android',
  threads: 'Mozilla/5.0 (Linux; Android 12; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/96.0.4664.104 Mobile Safari/537.36 Instagram 209 Barcelona',
  facebook: 'Mozilla/5.0 (Linux; Android 11; SM-A515F) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/91.0.4472.120 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/350.0.0.0.0;]',
  tiktok: 'Mozilla/5.0 (Linux; Android 11; Pixel 4) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/90.0.4430.210 Mobile Safari/537.36 BytedanceWebview/d8a21c6',
  webview: 'Mozilla/5.0 (Linux; Android 8.0.0; SM-G950F) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/80.0.3987.149 Mobile Safari/537.36 ; wv)',
};

async function shot(page: Page, name: string) {
  await page.screenshot({ path: `${ARTIFACTS}/${name}.png`, fullPage: true });
}

test.describe('public pages inside in-app browsers', () => {
  for (const [name, userAgent] of Object.entries(AGENTS)) {
    test(`${name} can see the job list, form, and subscribe page`, async ({ browser }) => {
      const context = await browser.newContext({ userAgent, viewport: { width: 360, height: 740 } });
      const page = await context.newPage();
      await page.goto('/');
      await expect(page.getByTestId('inapp-hint')).toBeVisible();
      await expect(page.getByTestId('job-list')).toBeVisible();
      await expect(page.locator('[aria-modal="true"]')).toHaveCount(0);
      await page.goto('/job/ulasan-skincare');
      await expect(page.getByTestId('apply-form')).toBeVisible();
      await expect(page.locator('input[type="file"]')).toHaveCount(1);
      await page.goto('/langganan');
      await expect(page.getByTestId('subscribe-form')).toBeVisible();
      await context.close();
    });
  }

  test('applies, subscribes, and confirms without leaving the webview', async ({ browser }) => {
    const context = await browser.newContext({ userAgent: AGENTS.instagram, viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await page.goto('/?lang=id');
    await shot(page, 'home-id');
    await page.goto('/job/ulasan-skincare?lang=id');
    await shot(page, 'form-id');
    await page.getByLabel('Nama').fill('Rani');
    await page.getByLabel('Email', { exact: true }).fill('rani.lamar@example.com');
    await page.locator('input[type="file"]').setInputFiles({ name: 'contoh.png', mimeType: 'image/png', buffer: Buffer.from('png') });
    await page.getByRole('button', { name: 'Kirim lamaran' }).click();
    await expect(page.getByTestId('apply-success')).toBeVisible();

    await page.goto('/langganan?lang=id');
    await shot(page, 'subscribe-id');
    await page.getByLabel('Email', { exact: true }).fill('e2e@example.com');
    await page.getByLabel('Kecantikan').check();
    await page.getByLabel('Username Instagram').fill('e2e.rani');
    await page.getByRole('checkbox', { name: /Saya setuju/ }).check();
    await page.getByTestId('subscribe-submit').click();
    await expect(page.getByTestId('subscribe-sent')).toBeVisible();

    const mailbox = await page.request.get('/api/dev/mailbox?to=e2e@example.com');
    const body = await mailbox.json();
    const confirmUrl = String(body.mail.text).match(/http:\/\/127\.0\.0\.1:3210\/langganan\/konfirmasi\?token=\S+/)?.[0];
    expect(confirmUrl).toBeTruthy();
    expect(String(body.mail.text)).toContain('/langganan/berhenti?token=');
    await page.goto(confirmUrl!);
    await page.getByTestId('confirm-button').click();
    await expect(page.getByTestId('confirmed')).toBeVisible();
    await context.close();
  });

  test('english screens and the form builder', async ({ page }) => {
    await page.goto('/?lang=en');
    await expect(page.getByRole('heading', { name: 'Jobs that fit your content.' })).toBeVisible();
    await shot(page, 'home-en');
    await page.goto('/job/ulasan-skincare?lang=en');
    await expect(page.getByLabel('Name')).toBeVisible();
    await shot(page, 'form-en');
    await page.goto('/langganan?lang=en');
    await expect(page.getByRole('button', { name: 'Email me a confirmation' })).toBeVisible();
    await shot(page, 'subscribe-en');

    await page.goto('/admin/masuk?lang=en');
    await page.getByLabel('Email').fill('admin@tali.test');
    await page.getByRole('button', { name: 'Email me a code' }).click();
    await page.getByLabel('Code').fill('424242');
    await page.getByTestId('admin-enter').click();
    await expect(page.getByTestId('admin-jobs')).toBeVisible();
    await page.goto('/admin/job/00000000-0000-4000-8000-000000000001/ubah?lang=en');
    await expect(page.getByTestId('form-builder')).toBeVisible();
    await shot(page, 'builder-en');
    const before = await page.getByTestId('builder-field').count();
    await page.getByTestId('add-field').click();
    await expect(page.getByTestId('builder-field')).toHaveCount(before + 1);

    await page.goto('/admin/job/00000000-0000-4000-8000-000000000001/ubah?lang=id');
    await expect(page.getByRole('button', { name: 'Tambah isian' })).toBeVisible();
    await shot(page, 'builder-id');
  });
});

test.describe('without javascript', () => {
  test.use({ javaScriptEnabled: false, userAgent: AGENTS.webview, viewport: { width: 360, height: 740 } });

  test('the job list and subscribe form are in the server html', async ({ page }) => {
    await page.goto('/?lang=id');
    await expect(page.getByTestId('job-list')).toBeVisible();
    await expect(page.getByTestId('inapp-hint')).toBeVisible();
    await page.goto('/langganan?lang=id');
    await expect(page.getByTestId('subscribe-form')).toBeVisible();
    await page.getByLabel('Email', { exact: true }).fill('nojs@example.com');
    await page.getByLabel('Kecantikan').check();
    await page.getByLabel('Username Instagram').fill('nojs');
    await page.getByRole('checkbox', { name: /Saya setuju/ }).check();
    await page.getByTestId('subscribe-submit').click();
    await expect(page.getByTestId('subscribe-sent')).toBeVisible();
  });
});
