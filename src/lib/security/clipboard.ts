/** Never blindly erase the clipboard. Read permission must already be granted,
 * the document must remain focused, and this copy operation must still be current.
 * Clipboard read/write is not atomic; this is best-effort only. */
export async function clearCopiedTextIfUnchanged(
  read: () => Promise<string>,
  clear: () => Promise<void>,
  expected: string,
  isCurrent: () => boolean,
): Promise<boolean> {
  try {
    if (!isCurrent() || !expected || (await read()) !== expected || !isCurrent()) return false;
    await clear();
    return true;
  } catch {
    return false;
  }
}

export async function attemptClipboardClear(expected: string, isCurrent: () => boolean) {
  if (!navigator.clipboard?.readText || !navigator.permissions?.query || !document.hasFocus()) return false;
  try {
    // Skip browsers which do not support this permission and avoid surprise prompts.
    const permission = await navigator.permissions.query({ name: 'clipboard-read' as PermissionName });
    if (permission.state !== 'granted') return false;
    return clearCopiedTextIfUnchanged(
      () => navigator.clipboard.readText(),
      () => navigator.clipboard.writeText(''),
      expected,
      () => isCurrent() && document.hasFocus() && permission.state === 'granted',
    );
  } catch {
    return false;
  }
}
