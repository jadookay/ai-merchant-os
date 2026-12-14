const { test, expect } = require('@playwright/test');

test('cold startup renders branded sign-in quickly and auth navigation responds immediately', async ({ page }) => {
  await page.addInitScript(() => {
    const client = {
      auth: {
        getSession: async () => ({ data: { session: null }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
        signInWithPassword: async () => ({ data: { user: null, session: null }, error: { message: 'Invalid login credentials' } }),
        signOut: async () => ({ error: null }),
        resetPasswordForEmail: async () => ({ error: null }),
        signInWithOAuth: async () => ({ error: null }),
        verifyOtp: async () => ({ data: { session: null }, error: { message: 'No test OTP' } }),
        signUp: async () => ({ data: { user: null, session: null }, error: { message: 'Not enabled in browser smoke tests' } }),
      },
      functions: { invoke: async () => ({ data: null, error: { message: 'Test-only unauthenticated response' } }) },
      from: () => { throw new Error('Unexpected database access during cold-start smoke test'); },
    };
    window.supabase = { createClient: () => client };
  });

  const started = Date.now();
  await page.goto('http://127.0.0.1:4173/preview-live/index.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#authScreen')).toBeVisible();
  await expect(page.locator('#authEmail')).toBeVisible();
  const coldStartMs = Date.now() - started;
  console.log('AIBOSX cold sign-in surface visible:', coldStartMs, 'ms');
  expect(coldStartMs).toBeLessThan(10000);

  const logo = page.locator('#authScreen .aibosx-brand-logo');
  await expect(logo).toBeVisible();
  await expect.poll(() => logo.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);

  const interactionStart = await page.evaluate(() => performance.now());
  await page.locator('#authTabStaff').click();
  await expect(page.locator('#staffPanel')).toBeVisible();
  const staffTabMs = await page.evaluate(start => performance.now() - start, interactionStart);
  console.log('AIBOSX staff-tab interaction:', staffTabMs.toFixed(1), 'ms');
  expect(staffTabMs).toBeLessThan(300);

  const returnStart = await page.evaluate(() => performance.now());
  await page.locator('#authTabSignIn').click();
  await expect(page.locator('#signinPanel')).toBeVisible();
  const returnTabMs = await page.evaluate(start => performance.now() - start, returnStart);
  console.log('AIBOSX sign-in-tab return:', returnTabMs.toFixed(1), 'ms');
  expect(returnTabMs).toBeLessThan(300);
});
