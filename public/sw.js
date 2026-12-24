// Network-only. Do not cache credentials, API responses, authentication pages,
// encrypted records, or vault pages. Offline vault access is not supported.
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.mode !== 'navigate' || event.request.method !== 'GET' ||
      url.origin !== self.location.origin || url.pathname !== '/' || url.search) return;
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>L.O.K offline</title><body><h1>You are offline.</h1><p>Reconnect to access L.O.K. Your vault is not stored by this service worker.</p></body></html>',
    {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex'}}
  )));
});
