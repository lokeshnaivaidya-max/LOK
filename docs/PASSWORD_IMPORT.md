# Importing Passwords Into LOK

LOK parses exported password files **100% locally inside your browser** (`src/lib/vault/passwordImport.ts` and `src/components/vault/PasswordImportView.tsx`). Unencrypted CSV/JSON files are never uploaded to any server.

---

## Supported Export Formats

| Source | File Type | Expected Columns / Structure |
| --- | --- | --- |
| Google Chrome / Chromium | `.csv` | `name`, `url`, `username`, `password`, `note` |
| Microsoft Edge | `.csv` | `name`, `url`, `username`, `password`, `note` |
| Mozilla Firefox | `.csv` | `url`, `username`, `password`, `httpRealm`, `formActionOrigin`, `guid` |
| Bitwarden | `.csv` or `.json` (unencrypted) | Items of `type = login` (or `type = 1`), preserving folder names as custom collections |
| 1Password | `.csv` | `Title`, `URL`/`Website`, `Username`, `Password`, `Notes` |
| Generic Password CSV | `.csv` | Flexible header aliases (`title`/`name`, `url`/`website`, `user`/`email`, `password`/`pass`, `notes`) |

> Encrypted Bitwarden JSON exports (`"encrypted": true`) are detected cleanly and rejected with a clear prompt instructing the user to export an unencrypted Bitwarden `.json` or `.csv` temporarily, then securely delete the export file after importing.

---

## Duplicate Handling & Safety Limits

- **10 MB max import file size** enforced before parsing.
- **Full RFC 4180 CSV parser** handles quoted commas, escaped quotes (`""`), CRLF/LF newlines inside notes, and UTF-8 / Unicode fields.
- **Duplicate detection**:
  - `Exact duplicate`: matching domain/title + username/email + password (unchecked by default so duplicates are skipped unless selected).
  - `Same account, updated password`: flagged clearly in preview so you can review and overwrite/import cleanly.
- Imported entries are automatically matched offline against LOK's local brand registry (`resolveItemBrand`), encrypted individually with `AES-256-GCM`, and synced cleanly.
- Always **delete the plaintext `.csv` or `.json` export file** from your computer and Trash/Recycle Bin immediately after importing.
