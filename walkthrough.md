# Security Summary

**Reviewed Files**: 22  
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Inline Script CSP | `vercel.json` / `index.html` | 25 / 44 | Pre-paint theme snippet lived inline in HTML, requiring an inline script allowance in Content Security Policy. | Medium | Fixed | Moved the theme initializer into `public/theme-init.js` and tightened `script-src` to `'self'` with `object-src 'none'`. |
| Cross-Site Request Checks | `api/_lib/securityServer.ts` | 125 | Browser POST validation checked the `Origin` header when present, without rejecting `Sec-Fetch-Site: cross-site` or validating `Referer` when `Origin` was absent. | Medium | Fixed | Blocked `Sec-Fetch-Site: cross-site`, added `Referer` origin validation, added trusted Vercel proxy IP extraction (`x-vercel-forwarded-for`), and enforced `no-store` headers on API responses. |
| API Rate Limits & Headers | `api/otp-request.ts`, `api/otp-verify.ts`, `api/recovery-complete.ts`, `api/send-email.ts`, `api/vault-config.ts`, `api/delete-account.ts`, `api/indexnow.ts` | Multiple | Burst thresholds were looser on recovery/email/config routes, `Retry-After` was omitted on several `429` paths, and invalid internal secret probes lacked rate limiting. | Medium | Fixed | Tightened persistent account and IP windows, added `Retry-After` + `Cache-Control: private, no-store, max-age=0` via `sendRateLimitExceeded`, and rate-limited invalid internal secret attempts. |
| Security Anomaly Monitoring | `supabase/migrations/20260103000001_lok_security_monitoring_and_limits_hardening.sql` | 1 | Rate-limit hits, OTP failures, and failed internal authorization checks were not captured in a dedicated non-secret telemetry table. | Low | Fixed | Added `public.operational_security_events` (locked strictly to `service_role`, storing hashed IP/user identifiers only, cooldown-throttled against log flooding) plus a cleanup function. |
| Raster Image Upload Check | `src/lib/brands/customLogoUpload.ts` | 6 | Client custom logo conversion checked `file.type` and size before creating an object URL, without verifying leading binary magic bytes. | Low | Fixed | Added `hasValidRasterMagicBytes` to verify PNG, JPEG, and WebP file signatures from the first 16 bytes before browser image decoding. |
| Client Import Bounds & Keys | `src/lib/vault/passwordImport.ts` | 15 | CSV/JSON import checked the 10 MB file size limit without capping row counts or filtering special JavaScript object property names from CSV headers. | Low | Fixed | Added `MAX_IMPORT_ROWS = 5000`, ignored `__proto__`, `constructor`, and `prototype` headers, and switched CSV row maps to null-prototype objects. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Zero-Knowledge Client Crypto | `src/lib/crypto/vaultCrypto.ts` | All vault records and keys remain encrypted on the user's device; servers store only opaque encrypted payloads and non-secret metadata. |
| Session Revocation & MFA | `api/_lib/securityServer.ts` | Every protected API route fails closed when a device session is revoked or when verified two-factor authentication is enrolled without a second-factor session. |
| Single-Use Recovery & OTP | `api/otp-verify.ts`, `api/recovery-complete.ts`, `api/delete-account.ts` | Challenges and authorizations are stored strictly as HMAC digests and consumed atomically inside locked database transactions. |
| Cross-Origin Isolation | `vercel.json` | Adds `Cross-Origin-Opener-Policy: same-origin-allow-popups` and `Cross-Origin-Resource-Policy: same-origin` alongside `X-Frame-Options: DENY`, HSTS, and `nosniff`. |
| Automated CI Security Gate | `.github/workflows/security.yml` | Runs TypeScript checking, unit tests, production build, dependency advisory audits, and static secret/sink scans on pushes and pull requests. |

---

## PoC Verification

### Inline Theme Script CSP Hardening

#### Summary
| Field | Value |
|---|---|
| Issue Type | Permissive Script Policy (`unsafe-inline`) |
| Impact | Medium |
| Affected File | `vercel.json:25` |
| Test Scenario | Rendered HTML or static asset serving an inline `<script>` block against the updated header policy. |

#### How It Was Fixed
Moved the theme boot logic out of `index.html` into `/public/theme-init.js` and updated `vercel.json` to enforce `script-src 'self'` and `object-src 'none'`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Browser loads `/` (`index.html`) | Only `<script src="/theme-init.js"></script>` and module bundle `<script type="module" src="/src/main.tsx">` are present. |
| 2 | Hosting serves `Content-Security-Policy` from `vercel.json:25` | `script-src 'self'` rejects any injected inline script blocks. |
| 3 | Theme loads from same-origin `/theme-init.js` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Theme flicker prevention remains functional without allowing inline scripts in browser execution policy.

---

### Cross-Site POST & Abusive API Burst Protection

#### Summary
| Field | Value |
|---|---|
| Issue Type | Cross-Site Request & Brute-Force Rate Limiting |
| Impact | Medium |
| Affected File | `api/_lib/securityServer.ts:125`, `api/otp-request.ts:86` |
| Test Scenario | `POST /api/otp-request` sent with `Sec-Fetch-Site: cross-site`, or repeated requests exceeding 3 requests per 15 minutes. |

#### How It Was Fixed
Blocked `Sec-Fetch-Site: cross-site` and untrusted `Referer` headers inside `validateRequestOrigin`, tightened per-user and IP rate-limit windows across API routes, and emitted `Retry-After` + `no-store` cache headers on every throttle response.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request hits `handleOtpRequest` at `api/otp-request.ts:47` | Calls `assertPostRequest(req, res, 4096)`. |
| 2 | `assertPostRequest` sets `Cache-Control: private, no-store, max-age=0` and runs `validateRequestOrigin(req)` | `Sec-Fetch-Site: cross-site` returns HTTP `403`. |
| 3 | Authenticated bursts evaluate `enforcePersistentRateLimit` (`api/otp-request.ts:86`) | Requests above 3 per 15m log a cooldown-throttled operational event and return HTTP `429` with `Retry-After`. |

#### Conclusion
**Fix Verified** - Cross-site requests and excessive bursts are stopped deterministically before challenge issuance or email relay execution.

---

### Client File Signature & Import Safety Bounds

#### Summary
| Field | Value |
|---|---|
| Issue Type | Spoofed Image Upload & Oversized/Polluted CSV Import |
| Impact | Low |
| Affected File | `src/lib/brands/customLogoUpload.ts:6`, `src/lib/vault/passwordImport.ts:15` |
| Test Scenario | Uploading `<svg onload=alert(1)>` renamed with MIME `image/png`, or CSV containing `__proto__` header / > 5,000 rows. |

#### How It Was Fixed
Added leading magic-byte validation (`hasValidRasterMagicBytes`) before image decoding, capped parsed imports at 5,000 rows (`MAX_IMPORT_ROWS`), and excluded special prototype property keys when building CSV row maps.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `processCustomLogoFile` reads the first 16 bytes via `file.slice(0, 16).arrayBuffer()` | PNG signature bytes `89 50 4E 47 0D 0A 1A 0A` fail to match `<svg...>`. |
| 2 | `parseImportPayload` runs `normalizeHeader` (`src/lib/vault/passwordImport.ts:253`) and `MAX_IMPORT_ROWS` check | Special keys return `''` and oversized batches throw before creating vault items. |
| 3 | Malformed/oversized input aborts cleanly in client memory | **Handled Safely** |

#### Conclusion
**Fix Verified** - Spoofed image files, special-key CSV headers, and oversized imports are rejected prior to processing.
