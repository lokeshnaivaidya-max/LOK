// This function is serialized by chrome.scripting; it must be self-contained.
// It never reads existing passwords, scans frames, submits forms, or fills
// hidden/ambiguous/disabled fields. Re-check the document and form at fill time.
export function inspectOrFill(payload = null) {
  const refuse = (error) => ({ok:false,error});
  if (window.top !== window || location.protocol !== 'https:' || location.origin === 'https://lok-snowy.vercel.app') return refuse('Only top-level HTTPS login pages are supported.');
  if (payload && payload.origin !== location.origin) return refuse('Website changed. Reopen the extension.');
  const visible = field => {
    const r = field.getBoundingClientRect();
    const s = getComputedStyle(field);
    return !field.disabled && !field.readOnly && !field.hidden && !field.closest('[inert], [hidden], [aria-hidden="true"]') &&
      field.getClientRects().length > 0 && r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility === 'visible' && s.opacity !== '0';
  };
  const sameAction = field => {
    const action = field.form?.getAttribute('action');
    try { return !action || new URL(action, document.baseURI).origin === location.origin; } catch { return false; }
  };
  const all = Array.from(document.querySelectorAll('input')).filter(visible);
  const passwordFields = all.filter(f => f.type === 'password');
  if (passwordFields.length > 1) return refuse('Ambiguous or registration form; no fields filled.');
  const password = passwordFields[0] || null;
  if (password && (['new-password','one-time-code'].some(token=>password.autocomplete.toLowerCase().split(/\s+/).includes(token)) || !sameAction(password))) return refuse('Not a supported login form.');
  const userFields = all.filter(f => ['text','email','tel'].includes(f.type) &&
    !f.autocomplete.toLowerCase().includes('one-time-code') && sameAction(f) &&
    (!password || (password.form ? password.form === f.form : !f.form)));
  const explicit = userFields.filter(f => f.autocomplete.toLowerCase().split(/\s+/).some(x=>['username','email'].includes(x)));
  const hinted = userFields.filter(f => f.type === 'email' || /^(?:username|user[_-]?name|email|login|identifier|user)$/i.test(f.name || f.id));
  const candidates = explicit.length ? explicit : hinted;
  if (candidates.length > 1) return refuse('Several username fields found; use manual entry.');
  const username = candidates[0] || null;
  if (!password && !username) return refuse('No supported visible login fields found.');
  const mode = password ? 'password' : 'username';
  if (!payload) return {ok:true,mode,origin:location.origin};
  if (mode !== payload.mode || (mode === 'password' && (typeof payload.password !== 'string' || !payload.password))) return refuse('Login form changed. Reopen the extension.');
  if (username && payload.username && username.value && username.value !== payload.username) return refuse('A different username is already entered.');
  if (password && password.value) return refuse('Password already entered; nothing overwritten.');
  if ((mode === 'username' && !payload.username) || (username && !payload.username)) return refuse('No matching saved username.');
  const setValue = (field,value) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,value);
    field.dispatchEvent(new Event('input',{bubbles:true}));
    field.dispatchEvent(new Event('change',{bubbles:true}));
  };
  if (username && !username.value && payload.username) setValue(username,payload.username);
  // The page's own input event handlers may replace or hide a field.
  if (password) {
    if (!password.isConnected || !visible(password) || !sameAction(password) || password.value || location.origin !== payload.origin) return refuse('Login form changed before password fill.');
    setValue(password,payload.password);
  }
  return {ok:true,mode};
}
