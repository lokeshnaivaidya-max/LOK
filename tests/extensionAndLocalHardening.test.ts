import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { eligibleLogin, httpsOrigin, matchesOrigin } from '../extension/protocol.js';
import { makeExtensionLogin } from '../src/lib/extension/vaultBridge';
import { clearCopiedTextIfUnchanged } from '../src/lib/security/clipboard';
import { getTrashRetention } from '../src/lib/vault/trashRetention';
import { analyzeVaultSecurity } from '../src/lib/security/passwordAnalysis';
import { createInteractivePreviewSeed } from '../src/lib/vault/previewSeed';
import type { UserPreferences } from '../src/types/vault';
const INITIAL_USER_PREFERENCES: UserPreferences = {theme:'light',autoLockMinutes:10,revealDurationSeconds:20,clipboardClearSeconds:30,passwordHistoryEnabled:true,passwordHistoryLimit:5,emailSecurityAlerts:true,emailNewDeviceAlerts:true};
import { generateSecret, DEFAULT_GENERATOR_OPTIONS } from '../extension/password-generator.js';

const sample = {...createInteractivePreviewSeed().items[0],id:crypto.randomUUID(),type:'login' as const,category:'personal' as const,websiteUrl:'https://example.com/login',title:'Example',username:'demo@example.com',email:'',password:'Fictional-password-123!',trashedAt:null};
test('extension restricts exact HTTPS origin and excludes unrelated secrets and trash',()=>{
  assert.ok(matchesOrigin('example.com/login','https://example.com'));
  for (const target of ['https://evil.example.com','http://example.com','https://example.com.evil.test','https://example.com:8443','https://example.com@evil.test','https://evil.test/?example.com']) assert.equal(matchesOrigin(sample.websiteUrl,target),false);
  assert.equal(httpsOrigin('https://lok-snowy.vercel.app/vault'),null);
  assert.equal(eligibleLogin({...sample,trashedAt:new Date().toISOString()},'https://example.com'),false);
  assert.equal(eligibleLogin({...sample,category:'api_keys'},'https://example.com'),false);
  assert.ok(eligibleLogin(sample,'https://example.com'));
});
test('extension creates only an exact-origin login, updates existing password without changing metadata',()=>{
  const input={type:'save' as const,origin:'https://example.com',itemId:sample.id,title:sample.title,username:sample.username,password:'Another-fictional-password!'};
  const updated=makeExtensionLogin(input,[sample],INITIAL_USER_PREFERENCES);
  assert.equal(updated.id,sample.id);
  assert.equal(updated.username,sample.username);
  assert.equal(updated.websiteUrl,sample.websiteUrl);
  assert.equal(updated.password,input.password);
  assert.throws(()=>makeExtensionLogin({...input,title:'Changed'},[sample],INITIAL_USER_PREFERENCES));
  assert.throws(()=>makeExtensionLogin({...input,origin:'https://example.com.evil.test'},[sample],INITIAL_USER_PREFERENCES));
  assert.throws(()=>makeExtensionLogin({...input,itemId:null},[sample],INITIAL_USER_PREFERENCES));
});
test('extension has minimal permissions and generated passwords adhere to requested length',()=>{
  const manifest=JSON.parse(fs.readFileSync('extension/manifest.json','utf8'));
  assert.deepEqual(manifest.permissions,['activeTab','scripting']);
  assert.deepEqual(manifest.host_permissions,['https://lok-snowy.vercel.app/*']);
  assert.ok(!manifest.externally_connectable);
  assert.ok(manifest.content_security_policy.extension_pages.includes("connect-src 'none'"));
  for(let i=0;i<10;i++){
    const password=generateSecret({...DEFAULT_GENERATOR_OPTIONS,length:24,excludeAmbiguous:true});
    assert.equal(password.length,24);assert.equal(/[0Oo1lI|]/.test(password),false);
  }
});
test('clipboard clear skips changed text and invalidated requests',async()=>{
  let cleared=0; const clear=async()=>{cleared++};
  assert.equal(await clearCopiedTextIfUnchanged(async()=> 'other',clear,'demo',()=>true),false);
  let valid=true;
  assert.equal(await clearCopiedTextIfUnchanged(async()=>{valid=false;return 'demo'},clear,'demo',()=>valid),false);
  assert.equal(await clearCopiedTextIfUnchanged(async()=> 'demo',clear,'demo',()=>true),true);
  assert.equal(cleared,1);
});
test('trash retention marks 30 days without deleting anything',()=>{
  const now=Date.parse('2026-12-24T00:00:00Z');
  assert.equal(getTrashRetention('2026-12-23T00:00:00Z',now)?.daysRemaining,29);
  assert.equal(getTrashRetention('2026-11-24T00:00:00Z',now)?.eligibleForDeletion,true);
  assert.equal(getTrashRetention(null,now),null);
});
test('health score does not penalize age or double count flagged passwords',()=>{
  const good={...sample,password:'Lp2@Qw4$Xt7!Zk9#Mn6^Hs3',passwordUpdatedAt:'2020-01-01T00:00:00Z'};
  assert.equal(analyzeVaultSecurity([good]).healthScore,100);
  const bad={...sample,id:crypto.randomUUID(),password:'123'};
  assert.equal(analyzeVaultSecurity([bad,{...bad,id:crypto.randomUUID()}]).healthScore,0);
  assert.equal(analyzeVaultSecurity([bad,good]).healthScore,50);
});

test('generated passphrase meter estimates random word selection instead of character length', async()=>{
  const {estimateGeneratedPassphraseStrength,DEFAULT_GENERATOR_OPTIONS} = await import('../src/lib/crypto/passwordGenerator');
  const options={...DEFAULT_GENERATOR_OPTIONS,mode:'passphrase' as const,wordCount:5};
  const low=estimateGeneratedPassphraseStrength(options);
  const high=estimateGeneratedPassphraseStrength({...options,wordCount:10});
  assert.ok(low.entropyBits < 50);
  assert.ok(high.entropyBits > low.entropyBits);
  assert.equal(estimateGeneratedPassphraseStrength({...options,capitalizeWords:false}).entropyBits,low.entropyBits);
});
