// Account authentication only; this never reads or derives vault keys.
export function browserSupportsAccountPasskeys(): boolean {
  return typeof window !== 'undefined' && window.isSecureContext &&
    typeof window.PublicKeyCredential === 'function' &&
    typeof navigator.credentials?.create === 'function' &&
    typeof navigator.credentials?.get === 'function';
}

export function accountPasskeyError(error: unknown, action: 'sign-in' | 'register' | 'manage'): string {
  const value = error && typeof error === 'object'
    ? error as {code?: string; name?: string; cause?: {name?: string}; status?: number}
    : {};
  const code = value.code;
  if (code === 'passkey_disabled') return 'Passkey sign-in is not enabled yet. Use Google or GitHub.';
  if (code === 'too_many_passkeys') return 'You have reached the passkey limit. Remove an unused passkey before adding another.';
  if (code === 'webauthn_credential_exists' || code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED')
    return 'This passkey is already registered.';
  if (code === 'webauthn_challenge_expired' || code === 'webauthn_challenge_not_found')
    return 'The passkey request expired. Please try again.';
  if (code === 'ERROR_INVALID_DOMAIN' || code === 'ERROR_INVALID_RP_ID')
    return 'Open the official L.O.K. website to use your passkey.';
  if (code === 'mfa_required') return 'Complete two-factor authentication before managing your passkeys.';
  if (code === 'session_revoked' || value.status === 401)
    return 'Your session is no longer active. Sign in again.';
  if (value.status === 429) return 'Too many passkey requests. Please wait a moment, then try again.';
  if (code === 'ERROR_CEREMONY_ABORTED' || ['NotAllowedError', 'AbortError'].includes(value.cause?.name || value.name || ''))
    return action === 'sign-in' ? 'Passkey sign-in was cancelled or no matching passkey was available. Try again or use Google or GitHub.'
      : 'Passkey verification was cancelled or unavailable. You can try again.';
  if (action === 'sign-in') return 'Could not sign in with a passkey. Use a registered passkey, or continue with Google or GitHub.';
  if (action === 'register') return 'Could not create a passkey. Check your device settings and try again.';
  return 'Could not manage your passkeys. Please retry.';
}
