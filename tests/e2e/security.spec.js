import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);const totp=require('../../../ibra-backend/src/shared/security/totp.js');
import { test, expect } from '@playwright/test';
const runtimeErrors=[];
test.beforeEach(async({page,context})=>{
 runtimeErrors.length=0;page.on('pageerror',error=>runtimeErrors.push(error.message));
 await context.route('**/*',route=>{
   const url=new URL(route.request().url());return ['127.0.0.1','localhost'].includes(url.hostname)?route.continue():route.abort('blockedbyclient');
 });
 await page.addInitScript(()=>{localStorage.setItem('language','en');localStorage.setItem('i18nextLng','en');localStorage.setItem('ibra-first-visit-notice-seen','true');localStorage.setItem('ibra-community-notice-seen','true');});
});
test.afterEach(()=>expect(runtimeErrors).toEqual([]));
const login=async(page,role='customer')=>{
 if(['admin','supervisor'].includes(role))await page.request.post('http://127.0.0.1:5057/__test/clock');
 await page.goto('/login');await page.locator('input[type=email]').fill(`${role}-e2e@example.invalid`);
 await page.locator('input[type=password]').first().fill('E2EFixturePass@1');
 await page.locator('button[type=submit]').click();
 if(['admin','supervisor'].includes(role)){await expect(page.locator('input[inputmode=numeric]').first()).toBeVisible();const response=await page.request.post('http://127.0.0.1:5057/__test/clock');const {now}=await response.json();const otp=totp.code('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',Math.floor(now/30000));const inputs=page.locator('input[inputmode=numeric]');for(let i=0;i<6;i++)await inputs.nth(i).fill(otp[i]);await page.locator('button[type=submit]').click();}
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('auth-storage')||'{}').state?.isAuthenticated)).toBe(true);
};
const ready=async(page)=>{
 await expect(page.locator('.app-boot-loader')).toHaveCount(0,{timeout:15000});
 await expect(page.locator('main')).toBeVisible();
 await expect(page.locator('main h1, main h2, main h3').first()).toBeVisible({timeout:15000});
};
test('guest cannot open a protected account',async({page})=>{
 await page.goto('/account');await expect(page).toHaveURL(/\/(auth|login)/);
});
test('real customer login persists through reload and opens wallet',async({page})=>{
 await login(page);await page.goto('/wallet');await ready(page);await expect(page).toHaveURL(/\/wallet/);await page.reload();await ready(page);
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('auth-storage')||'{}').state?.isAuthenticated)).toBe(true);
 await expect(page).toHaveURL(/\/wallet/);
});
test('customer cannot navigate to administration',async({page})=>{
 await login(page);await page.goto('/admin/users');await expect(page).not.toHaveURL(/\/admin\/users/);
});
test('supervisor opens permitted orders and cannot open administrator settings',async({page})=>{
 await login(page,'supervisor');await page.goto('/admin/orders');await ready(page);await expect(page).toHaveURL(/\/admin\/orders/);
 await page.goto('/admin/supervisors');await expect(page).not.toHaveURL(/\/admin\/supervisors/);
});
test('administrator opens user, order, supplier and deposit workflows without credential state',async({page})=>{
 await login(page,'admin');
 for(const route of ['/admin/users','/admin/orders','/admin/suppliers','/admin/payments']){await page.goto(route);await ready(page);await expect(page).toHaveURL(new RegExp(route));await expect(page.locator('main h1')).not.toBeEmpty();await expect(page.locator('body')).not.toContainText('Internal Server Error');}
 const storage=await page.evaluate(()=>JSON.stringify(localStorage));expect(storage).not.toContain('PROVIDER_CREDENTIAL_KEYS');expect(storage).not.toContain('enc:v2:');
 await page.screenshot({path:'../security-review/evidence/admin-payments.png',fullPage:true});
});
for(const status of [401,403,503])test(`ordinary ${status} profile errors preserve valid sessions`,async({page})=>{
 await login(page);await page.route('**/api/users/me',route=>route.fulfill({status,contentType:'application/json',body:JSON.stringify({success:false,code:'AUTHORIZATION_ERROR',message:'Synthetic ordinary error'})}));
 await page.reload();await page.waitForTimeout(500);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('auth-storage')||'{}').state?.isAuthenticated)).toBe(true);
});
test('genuine session invalidation clears authenticated browser state',async({page})=>{
 await login(page);await page.route('**/api/users/me',route=>route.fulfill({status:401,contentType:'application/json',body:JSON.stringify({success:false,code:'SESSION_REVOKED',message:'Session revoked'})}));
 await page.reload();await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('auth-storage')||'{}').state?.isAuthenticated)).toBe(false);
});
test('legacy query token cannot sign in a browser',async({page})=>{
 await page.goto('/auth?token=synthetic-legacy-token');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('auth-storage')||'{}').state?.isAuthenticated||false)).toBe(false);
});
test('customer places a real manual order through the purchase interface',async({page})=>{
 await login(page);await page.goto('/products');await ready(page);
 await page.getByText('E2E manual product',{exact:true}).first().click();
 await page.getByPlaceholder(/Enter User ID|آيدي|معرف/).fill('fixture-player');
 const submission=page.waitForResponse(r=>/\/api\/(?:me\/)?orders$/.test(r.url())&&r.request().method()==='POST');
 await page.getByRole('button',{name:/^(Buy|شراء)$/}).click();
 expect((await submission).status()).toBe(201);
 await expect(page.getByText(/Completed successfully|تمت العملية بنجاح/)).toBeVisible();
 await page.goto('/orders');await ready(page);await expect(page.getByText('E2E manual product',{exact:false}).first()).toBeVisible();
});
test('administrator adds balance using the real wallet interface with idempotency',async({page})=>{
 await login(page,'admin');await page.goto('/admin/wallet');await ready(page);
 await page.getByPlaceholder(/Enter topup amount|أدخل مبلغ الإضافة/).fill('5');
 const submission=page.waitForResponse(r=>/\/api\/admin\/wallets\/[^/]+\/add$/.test(r.url())&&r.request().method()==='POST');
 await page.getByRole('button',{name:/Add to my balance|إضافة رصيد لحسابي/}).click();
 const response=await submission;expect(response.status()).toBe(201);
 expect(response.request().headers()['idempotency-key']).toMatch(/^[a-f0-9-]{36}$/);
 expect((await response.json()).data.transaction.amount).toBe(5);
});
test('browser logout revokes its original server token',async({page})=>{
 await login(page);await page.goto('/wallet');await ready(page);
 const token=await page.evaluate(()=>JSON.parse(localStorage.getItem('auth-storage')).state.token);
 await page.evaluate(async()=>{const {default:store}=await import('/src/store/useAuthStore.js');await store.getState().logout();});
 const response=await page.request.get('http://127.0.0.1:5057/api/users/me',{headers:{Authorization:`Bearer ${token}`}});
 expect(response.status()).toBe(401);expect((await response.json()).code).toBe('SESSION_REVOKED');
});


test('privileged restricted enrollment, private QR, recovery codes and recovery reenrollment',async({page})=>{
 await login(page,'unenrolled');await page.goto('/admin/users');
 await expect(page.getByRole('heading',{name:'Authenticator security'})).toBeVisible();
 await page.getByRole('button',{name:'Set up authenticator',exact:true}).click();
 const key=await page.locator('code').textContent();
 await expect(page.getByAltText('Authenticator enrollment QR code')).toBeVisible();
 const {now}=await (await page.request.post('http://127.0.0.1:5057/__test/clock')).json();
 await page.getByLabel('Authenticator code',{exact:false}).fill(totp.code(key,Math.floor(now/30000)));
 await page.getByRole('button',{name:'Confirm enrollment',exact:true}).click();
 await expect(page.getByRole('button',{name:'I saved my recovery codes'})).toBeVisible();
 const codes=(await page.locator('pre').textContent()).split('\n');expect(codes).toHaveLength(10);
 expect(await page.evaluate(()=>localStorage.getItem('auth-storage'))).not.toContain(key);
 expect(await page.evaluate(()=>localStorage.getItem('auth-storage'))).not.toContain(codes[0]);
 await page.getByRole('button',{name:'I saved my recovery codes'}).click();await ready(page);
 const oldToken=await page.evaluate(()=>JSON.parse(localStorage.getItem('auth-storage')).state.token);
 await page.evaluate(async()=>{const {default:store}=await import('/src/store/useAuthStore.js');await store.getState().logout();});
 await page.goto('/login');await page.locator('input[type=email]').fill('unenrolled-e2e@example.invalid');await page.locator('input[type=password]').first().fill('E2EFixturePass@1');await page.locator('button[type=submit]').click();
 await page.getByRole('button',{name:'Use recovery code',exact:true}).click();await page.getByLabel('Recovery code',{exact:true}).fill(codes[0]);await page.locator('button[type=submit]').click();
 await expect(page.getByRole('heading',{name:'Authenticator security'})).toBeVisible();
 expect((await page.request.get('http://127.0.0.1:5057/api/admin/users',{headers:{Authorization:`Bearer ${oldToken}`}})).status()).toBe(401);
});

test('sensitive recovery regeneration prompts step-up without logging out or extending session',async({page})=>{
 await login(page,'admin');await page.goto('/account-security');await expect(page.getByRole('heading',{name:'Authenticator security'})).toBeVisible();
 const original=await page.evaluate(()=>{const token=JSON.parse(localStorage.getItem('auth-storage')).state.token;return JSON.parse(atob(token.split('.')[1]));});
 const {now}=await (await page.request.post('http://127.0.0.1:5057/__test/clock',{data:{advanceMs:360000}})).json();
 await page.getByRole('button',{name:'Regenerate recovery codes',exact:true}).click();
 await expect(page.getByRole('dialog',{name:'Verify sensitive action'})).toBeVisible();
 await page.getByLabel('Step-up authenticator code').fill(totp.code('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',Math.floor(now/30000)));
 const verification=page.waitForResponse(r=>r.url().endsWith('/auth/mfa/step-up/verify'));
 const regeneration=page.waitForResponse(r=>r.url().endsWith('/auth/mfa/recovery/regenerate')&&r.status()!==403);
 await page.getByRole('button',{name:'Verify and continue',exact:true}).click();
 const verified=await verification;expect(verified.status(),JSON.stringify((await verified.json()).code)).toBe(200);
 const regenerated=await regeneration;expect(regenerated.status(),JSON.stringify((await regenerated.json()).code)).toBe(200);
 await expect(page.getByRole('button',{name:'I saved my recovery codes'})).toBeVisible();await page.getByRole('button',{name:'I saved my recovery codes'}).click();
 expect(await page.evaluate(()=>{const token=JSON.parse(localStorage.getItem('auth-storage')).state.token;return JSON.parse(atob(token.split('.')[1])).exp;})).toBe(original.exp);
});

test('browser reopening preserves a valid original session and controlled clock expires it at its boundary',async({page,browser})=>{
 await login(page);await page.goto('/wallet');await ready(page);
 const state=await page.context().storageState();const reopened=await browser.newContext({storageState:state});await reopened.route('**/*',route=>['127.0.0.1','localhost'].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
 try{const tab=await reopened.newPage();await tab.goto('http://127.0.0.1:5179/wallet');await ready(tab);
 const exp=await tab.evaluate(()=>JSON.parse(atob(JSON.parse(localStorage.getItem('auth-storage')).state.token.split('.')[1])).exp);
 await tab.clock.install({time:(exp-1)*1000});await tab.reload();await expect.poll(()=>tab.evaluate(()=>JSON.parse(localStorage.getItem('auth-storage')).state.isAuthenticated)).toBe(true);
 await tab.clock.runFor(1000);await expect.poll(()=>tab.evaluate(()=>JSON.parse(localStorage.getItem('auth-storage')).state.isAuthenticated)).toBe(false);
 }finally{await reopened.close();}
});
