import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isSessionInvalidation } from '../src/utils/sessionPolicy.js';
import { userHasPermission, sanitizePersistedUser } from '../src/utils/authRoles.js';
import { pngToIco } from '../scripts/png-to-ico.mjs';
import sharp from 'sharp';
for(const status of [401,403,429,500,503]) test(`ordinary ${status} preserves sessions`,()=>assert.equal(isSessionInvalidation({response:{status,data:{code:'AUTHORIZATION_ERROR'}}}),false));
for(const code of ['TOKEN_EXPIRED','JWT_EXPIRED','INVALID_TOKEN','AUTH_TOKEN_INVALID','SESSION_REVOKED']) test(`${code} invalidates only a 401 session`,()=>{
  assert.equal(isSessionInvalidation({response:{status:401,data:{code}}}),true);
  assert.equal(isSessionInvalidation({response:{status:503,data:{code}}}),false);
});
test('network errors preserve sessions',()=>assert.equal(isSessionInvalidation(new Error('Network error')),false));
test('messages about unrelated provider tokens do not invalidate sessions',()=>assert.equal(isSessionInvalidation({response:{status:401,data:{message:'Supplier token invalid'}}}),false));
test('customer permissions never elevate role',()=>assert.equal(userHasPermission({role:'customer',permissions:['wallet.adjust']},'wallet.adjust'),false));
test('supervisor permissions allow only explicitly assigned capabilities',()=>{
  assert.equal(userHasPermission({role:'supervisor',permissions:['orders.view']},'orders.view'),true);
  assert.equal(userHasPermission({role:'supervisor',permissions:['orders.view']},'wallet.adjust'),false);
});
test('PNG ICO encoder produces correct offsets and decodable image payloads',async()=>{
  const a=await sharp({create:{width:16,height:16,channels:4,background:'red'}}).png().toBuffer();
  const b=await sharp({create:{width:32,height:32,channels:4,background:'blue'}}).png().toBuffer();
  const ico=pngToIco([a,b]);assert.equal(ico.readUInt16LE(2),1);assert.equal(ico.readUInt16LE(4),2);
  assert.equal(ico.readUInt32LE(18),38);assert.equal(ico.readUInt32LE(34),38+a.length);
  assert.equal((await sharp(ico.subarray(38,38+a.length)).metadata()).width,16);
});

test('persisted user profile excludes reusable API tokens and authentication challenges',()=>{
  const safe=sanitizePersistedUser({name:'Fixture',apiToken:'one-time-token',password:'fixture',twoFactorOtp:'123456',sessionVersion:'stamp'});
  assert.deepEqual(safe,{name:'Fixture'});
});

for(const code of ['STEP_UP_REQUIRED','MFA_REQUIRED','MFA_RATE_LIMITED'])test(`${code} preserves the authenticated session`,()=>assert.equal(isSessionInvalidation({response:{status:403,data:{code}}}),false));
test('persisted profile excludes TOTP enrollment and recovery material',()=>assert.deepEqual(sanitizePersistedUser({name:'fixture',totpSecret:'encrypted',totpLastStep:4,recoveryHashes:['hash'],recoveryCodes:['code'],secret:'key',otpauthUri:'uri',qrDataUrl:'qr'}),{name:'fixture'}));
