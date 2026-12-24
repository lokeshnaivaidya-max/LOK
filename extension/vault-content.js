// Runs in the isolated world only on the official L.O.K origin, not other sites.
(() => {
  const origin = 'https://lok-snowy.vercel.app';
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (sender.id !== chrome.runtime.id || sender.url !== chrome.runtime.getURL('popup.html') ||
        message?.kind !== 'lok-companion-request' || location.origin !== origin ||
        !/^\/vault\/?$|^\/settings\/?$/.test(location.pathname) || window.top !== window) return false;
    const channel = new MessageChannel();
    let settled = false;
    let timeout;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      channel.port1.close();
      sendResponse(result);
    };
    timeout = setTimeout(() => finish({ok:false,error:'Unlock or refresh your L.O.K vault, then return to this site.'}), message.request?.type === 'save' ? 45000 : 12000);
    channel.port1.onmessage = event => finish(event.data);
    try {
      window.postMessage({kind:'lok-extension-v1-request', id:crypto.randomUUID(), request:message.request}, origin, [channel.port2]);
    } catch { finish({ok:false,error:'Unable to connect to your vault.'}); }
    return true;
  });
})();
