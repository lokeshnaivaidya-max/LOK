import { LOK_ORIGIN, httpsOrigin } from './protocol.js';
import { inspectOrFill } from './autofill.js';
import { DEFAULT_GENERATOR_OPTIONS, generateSecret } from './password-generator.js';
const $ = id => document.getElementById(id);
const status = message => { $('status').textContent = message; };
let target, origin, docId, mode, vault, entries = [], selected, busy = false, connected = false;
const current = async () => {
  const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
  return tab?.id === target?.id && httpsOrigin(tab.url) === origin;
};
const send = async request => {
  if (!vault?.id) throw new Error('Open your vault first.');
  const result = await chrome.tabs.sendMessage(vault.id,{kind:'lok-companion-request',request},{frameId:0});
  if (!result?.ok) throw new Error(result?.error || 'Vault unavailable.');
  return result;
};
function controls() {
  $('open').hidden = connected;
  $('search').disabled = busy || !connected;
  $('lock').disabled = busy || !connected;
  $('new').disabled = busy || !connected;
  $('update').disabled = busy || !connected || !selected;
  render();
}
function render() {
  $('results').replaceChildren();
  const query = $('search').value.trim().toLowerCase();
  for (const entry of entries.filter(e => (e.title+' '+e.username).toLowerCase().includes(query))) {
    const row = document.createElement('div'); row.className = 'result';
    const select = document.createElement('button'); select.type = 'button'; select.className = 'entry';
    select.setAttribute('aria-pressed',String(selected?.id===entry.id));
    const title = document.createElement('strong'); title.textContent=entry.title;
    const user = document.createElement('small'); user.textContent=entry.username || 'No username';
    select.append(title,user);
    select.disabled = busy || !connected;
    select.onclick = () => { selected=entry; $('title').value=entry.title; $('username').value=entry.username; $('secret').value=''; controls(); };
    const fill = document.createElement('button'); fill.textContent='Fill'; fill.type='button'; fill.disabled=busy || !connected || !mode || !docId;
    fill.onclick=()=>run(async()=>{
      if (!await current()) throw new Error('Website changed. Reopen the extension.');
      const {credential} = await send({type:'fill',origin,itemId:entry.id,mode});
      if (!await current() || credential?.origin!==origin) throw new Error('Website changed. Nothing filled.');
      const [result] = await chrome.scripting.executeScript({target:{tabId:target.id,documentIds:[docId]},func:inspectOrFill,args:[{...credential,mode}]});
      if (!result?.result?.ok) throw new Error(result?.result?.error || 'Form changed. Nothing filled.');
      status(mode==='username'?'Username filled. Continue on the site.':'Login filled. Review and submit it yourself.');
    });
    row.append(select,fill); $('results').append(row);
  }
  if (connected && !$('results').childElementCount) {
    const note = document.createElement('p'); note.className='muted'; note.textContent=entries.length?'No matching search results.':'No saved logins for this exact origin.'; $('results').append(note);
  }
}
async function run(fn) {
  if (busy) return;
  busy=true; controls();
  try { await fn(); } catch(e) { status(e instanceof Error ? e.message : 'Operation failed. Reopen the extension.'); }
  finally { busy=false; controls(); }
}
async function connect(){
  [target]=await chrome.tabs.query({active:true,currentWindow:true});
  origin=httpsOrigin(target?.url);
  if(!origin){$('site').textContent='Unsupported website';status('Open an HTTPS login page to use the companion.');return;}
  $('site').textContent=origin; $('title').value=new URL(origin).hostname;
  try {
    const [probe]=await chrome.scripting.executeScript({target:{tabId:target.id,frameIds:[0]},func:inspectOrFill,args:[null]});
    if(probe?.result?.ok && probe.result.origin===origin && probe.documentId){mode=probe.result.mode;docId=probe.documentId;}
  }catch{/* unsupported page; manual saving remains available */}
  const vaults=(await chrome.tabs.query({url:LOK_ORIGIN+'/*',currentWindow:true})).filter(t=>{try{return /^\/(vault|settings)\/?$/.test(new URL(t.url).pathname)}catch{return false}});
  if(vaults.length>1){status('Keep just one L.O.K vault tab open, then reopen the extension.');return;}
  vault=vaults[0];
  if(!vault){status('Open and unlock L.O.K once, then return here.');return;}
  try { entries=(await send({type:'list',origin})).items || []; connected=true; status(mode?'Choose a login to fill.':'No supported login form detected. You can still save a login manually.'); }
  catch {status('Unlock and sync the L.O.K vault, then reopen the extension.');}
}
$('search').oninput=render;
$('open').onclick=async()=>{if(vault?.id)await chrome.tabs.update(vault.id,{active:true});else await chrome.tabs.create({url:LOK_ORIGIN+'/vault'});window.close();};
$('lock').onclick=()=>run(async()=>{await send({type:'lock'});connected=false;entries=[];selected=null;$('secret').value='';$('generated').value='';status('Vault locked.');});
async function save(update) {
  if(!await current()) throw new Error('Website changed. Reopen the extension.');
  const title=$('title').value.trim(), username=$('username').value.trim(), password=$('secret').value;
  if(!title||!username||!password) throw new Error('Enter a title, username and password.');
  if(update&&!selected) throw new Error('Select the login to update.');
  if(update && !confirm('Update '+selected.title+' ('+selected.username+') for '+origin+'?'))return;
  status('Encrypting and saving in your vault…');
  try { await send({type:'save',origin,itemId:update?selected.id:null,title,username,password}); }
  finally { $('secret').value=''; }
  selected=null;
  try {entries=(await send({type:'list',origin})).items || [];status('Saved to your encrypted vault.');}
  catch{status('Save confirmed. Reopen the companion to refresh logins.');}
}
$('new').onclick=()=>run(()=>save(false));$('update').onclick=()=>run(()=>save(true));
$('length').oninput=()=>{$('length-value').value=$('length').value;};
$('generate').onclick=()=>{if(!['upper','lower','digits','symbols'].some(id=>$(id).checked)){status('Choose at least one character type.');return;}$('generated').value=generateSecret({...DEFAULT_GENERATOR_OPTIONS,length:Number($('length').value),uppercase:$('upper').checked,lowercase:$('lower').checked,numbers:$('digits').checked,symbols:$('symbols').checked,excludeAmbiguous:true});};
$('copy').onclick=()=>run(async()=>{if(!$('generated').value)throw new Error('Generate a password first.');await navigator.clipboard.writeText($('generated').value);status('Copied. Clear your clipboard when finished.');});
$('use').onclick=()=>{if($('generated').value){$('secret').value=$('generated').value;$('generated').value='';$('secret').closest('details').open=true;}};
window.addEventListener('pagehide',()=>{$('secret').value='';$('generated').value='';});
void run(connect);
