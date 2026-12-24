# L.O.K Vault Companion — review candidate v0.1.0

**Not a released extension. Do not install it to handle real credentials until the browser acceptance tests and security review have passed.** Chrome and Edge Manifest V3 are the intended first targets. Firefox compatibility has not been verified. This bundle does not contain actual credentials, account tokens, or the vault encryption key.

## Architecture

The extension is intentionally a companion to a single open, unlocked, synced L.O.K website tab rather than a second independent vault. Sign in with Google or GitHub, satisfy the existing MFA and type the vault passphrase on the official vault page. The website keeps the key and decryption logic in memory. The popup obtains summaries for only the active site's exact HTTPS origin. The bridge checks session revocation, MFA, account identity, unlock/inactivity state and sync readiness before list/fill/save. The existing cryptographic save path persists ciphertext to the backend. It supports manual new-login saving and password-only updates after explicit input and confirmation. The companion stores neither the VEK, passphrase, session token nor credentials in extension storage.

User-triggered autofill uses activeTab and scripting, with a one-time top-frame inspection. The popup binds the fill to that exact Chrome document ID and origin and rechecks field visibility and form context at injection time. It rejects cross-origin mismatches, ambiguous fields, multiple password fields, new-password / OTP forms, cross-origin action URLs and populated password fields. It never auto-submits. Multi-step forms work only when the appropriate visible field is recognized. Some Gmail, Instagram and GitHub sign-in flows use different subdomains or nonstandard widgets: save the exact login origin and test with a disposable account; do not broaden matching. Passwords already supplied to a site can be read by that site's code. This is inherent in autofill, not a promise of secrecy from the target website.

Permissions: activeTab, scripting and the exact official web vault host. No all-sites persistent access, network client, background worker, external messaging, or persistent extension storage. A content script validates the popup ID and URL and uses a one-time MessageChannel to the official page. The official same-origin page remains part of the trusted computing base. The bridge does not defend against malicious official-origin JavaScript or a compromised browser, extension, operating system or target site. Authoritative test in a clean browser is required.

## Install for review only

1. Keep a private working copy of the repository, apply the reviewed source overlay, and install dependencies. Do not push or deploy yet.
2. Extract the companion ZIP. In Chrome open chrome://extensions; in Edge open edge://extensions. Turn on Developer mode, choose Load unpacked and select the folder containing manifest.json. The zip by itself is not a marketplace installation.
3. Inspect the popup password generator without connecting a vault. No real account data should be entered.
4. Autofill/save/lock need the matching **updated server-hosted website**. The currently deployed site does not have this bridge. For safe integration testing, set up a separate authorized HTTPS staging hostname and isolated Supabase project with synthetic seed accounts, and change the exact allowed hostname consistently in manifest.json, protocol.js, autofill.js, vault-content.js and src/App.tsx. Never replace the restriction with a wildcard. A normal local Vite server cannot serve the protected Vercel APIs. This staging environment requires explicit approval; nothing has been deployed.
5. Once an isolated matching app is ready, unlock it, keep one vault tab in the same window, go to a test HTTPS login page, click the extension and select Fill. The extension should populate only the intended field, then leave submission to the user. After inactivity or manual lock, reconnect by unlocking the website. Existing idle lock preference is inherited; there is no separate extension timer.

## Required acceptance tests before real use or publication

- Chrome and Edge: permission prompt, installation, popup layout in both themes, popup closing/reopening.
- Disposable local/staging auth: signed-out, locked, synced, offline, stale session, MFA requirement, revoked session, switched account; no secret on failed validation.
- HTTPS test sites: exact origin, subdomain/port mismatch, userinfo URL, cross-origin iframes, cross-origin form action, populated fields, invisible inputs, navigation/document replacement, multi-step login, multiple password fields. Verify no submit, no unintended fill, and no credential in logs/storage.
- Save new and update: duplicate rejection, metadata preservation, password history, encryption before sync, conflicts, interrupted requests, failed network and lock during operations.
- Clipboard and generator: requested character classes, no persistent data, copy errors; clear copied data manually. Review extension code and dependencies with an independent security specialist.
- Confirm existing web vault login, sync, recovery and deletion with fictional records. Verify that no test uses actual production user data.
- Evaluate Firefox APIs separately. Do not publish to the Chrome Web Store or other marketplace until explicitly approved.

Development resources: [Chrome activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab), [scripting API](https://developer.chrome.com/docs/extensions/reference/api/scripting), [content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts), [Manifest V3 policies](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3).

Generator implementation is derived from src/lib/crypto/passwordGenerator.ts. Regenerate the JS with Node 24 using stripTypeScriptTypes from node:module or an appropriate TypeScript compiler when that source changes. The font files retain their original OFL licenses.
