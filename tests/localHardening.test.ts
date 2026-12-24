import test from 'node:test';
import assert from 'node:assert/strict';
import { clearCopiedTextIfUnchanged } from '../src/lib/security/clipboard';
import { getTrashRetention } from '../src/lib/vault/trashRetention';
import { analyzeVaultSecurity } from '../src/lib/security/passwordAnalysis';
import { createInteractivePreviewSeed } from '../src/lib/vault/previewSeed';

const sample = {...createInteractivePreviewSeed().items[0],id:crypto.randomUUID(),type:'login' as const,category:'personal' as const,websiteUrl:'https://example.com/login',title:'Example',username:'demo@example.com',email:'',password:'Fictional-password-123!',trashedAt:null};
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
