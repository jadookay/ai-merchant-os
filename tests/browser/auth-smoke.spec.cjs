const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const calls = [];
    const client = {
      auth: {
        getSession: async () => ({ data: { session: null }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
        signInWithPassword: async credentials => {
          calls.push({ ...credentials });
          return { data: { user: null, session: null }, error: { message: 'Invalid login credentials' } };
        },
        signOut: async () => ({ error: null }),
        resetPasswordForEmail: async () => ({ error: null }),
        signInWithOAuth: async () => ({ error: null }),
        verifyOtp: async () => ({ data: { session: null }, error: { message: 'No test OTP' } }),
        signUp: async () => ({ data: { user: null, session: null }, error: { message: 'Not enabled in browser smoke tests' } }),
      },
      functions: {
        invoke: async () => ({ data: null, error: { message: 'This legacy phone-only account cannot use PIN-only staff sign-in yet.' } }),
      },
      from: () => { throw new Error('Unexpected database access in unauthenticated smoke test'); },
    };
    window.__AUTH_TEST_CALLS = calls;
    window.supabase = { createClient: () => client };
    window.turnstile = { render: (_host, options) => { options.callback('browser-smoke-token'); return 'test-widget'; }, reset() {} };
  });
  await page.goto('http://127.0.0.1:4173/preview-live/index.html');
  await expect(page.locator('#authScreen')).toBeVisible();
  await expect(page.locator('#authEmail')).toBeVisible();
});

test('phone sign-in attempts the phone-derived alias then native phone password fallback', async ({ page }) => {
  await page.locator('#authEmail').fill('0788 123 456');
  await page.locator('#authPassword').fill('synthetic-test-password');
  await page.locator('#authSignInBtn').click();
  await expect(page.locator('#authStatus')).toContainText(/invalid login|not recognized|sign-in/i);
  const calls = await page.evaluate(() => window.__AUTH_TEST_CALLS);
  expect(calls.length).toBe(2);
  expect(calls[0].email).toBe('p250788123456@phone-login.shericeri.test');
  expect(calls[1].phone).toBe('+250788123456');
});

test('unlinked contact-email failure gives an honest phone-first account explanation', async ({ page }) => {
  await page.locator('#authEmail').fill('owner@example.test');
  await page.locator('#authPassword').fill('synthetic-test-password');
  await page.locator('#authSignInBtn').click();
  await expect(page.locator('#authStatus')).toContainText('optional contact email on a phone-first account');
  const calls = await page.evaluate(() => window.__AUTH_TEST_CALLS);
  expect(calls.length).toBe(1);
  expect(calls[0].email).toBe('owner@example.test');
});

test('staff PIN panel validates and presents a safe fallback for legacy phone-only identities', async ({ page }) => {
  await page.locator('#authTabStaff').click();
  await expect(page.locator('#staffPanel')).toBeVisible();
  await page.locator('#staffMerchantCode').fill('123456');
  await page.locator('#staffIdentifier').fill('+250788123456');
  await page.locator('#staffPin').fill('123456');
  await page.getByRole('button', { name: 'Sign in as team member' }).click();
  await expect(page.locator('#authStatus')).toContainText('legacy phone-only account cannot use PIN-only staff sign-in yet');
});
