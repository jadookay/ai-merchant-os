const { test, expect } = require('@playwright/test');

test('isolated preview explains that production trial accounts are not copied into test authentication', async ({ page }) => {
  await page.addInitScript(() => {
    const calls=[];
    const client={
      auth:{
        getSession:async()=>({data:{session:null},error:null}),
        onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),
        signInWithPassword:async credentials=>{
          calls.push(credentials);
          return {data:{user:null,session:null},error:{code:'phone_provider_disabled',message:'Phone logins are disabled'}};
        },
        signOut:async()=>({error:null}),
        resetPasswordForEmail:async()=>({error:null}),
        signInWithOAuth:async()=>({error:null}),
        verifyOtp:async()=>({data:{session:null},error:null}),
        signUp:async()=>({data:{user:null,session:null},error:null})
      },
      functions:{invoke:async()=>({data:null,error:{message:'Preview-only test'}})},
      from:()=>{throw new Error('Production account lookup is not permitted in this isolated preview test');}
    };
    window.__TRIAL_BOUNDARY_CALLS=calls;
    window.supabase={createClient:()=>client};
  });
  await page.goto('http://127.0.0.1:4173/preview-live/index.html',{waitUntil:'domcontentloaded'});
  await page.locator('#authEmail').fill('0788 123 456');
  await page.locator('#authPassword').fill('synthetic-test-password');
  await page.locator('#authSignInBtn').click();
  await expect(page.locator('#authStatus')).toContainText('production trial accounts are not copied into this preview');
  const calls=await page.evaluate(()=>window.__TRIAL_BOUNDARY_CALLS);
  expect(calls).toHaveLength(1);
});
