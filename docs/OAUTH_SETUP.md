# Supabase Database & OAuth Provider Setup

## 1. Create Supabase Project & Run Migration

1. Create a new project in [Supabase](https://supabase.com/dashboard).
2. Open **SQL Editor** in the Supabase dashboard.
3. Paste and run the full contents of `supabase/migrations/20260101000001_lok_initial_schema.sql`.
4. Verify that RLS is enabled on `user_profiles`, `vault_configs`, `vault_items`, `vault_collections`, `user_preferences`, and `security_events`.

## 2. Configure Redirect URLs

In **Authentication → URL Configuration**:

- **Site URL**: `https://your-production-domain.vercel.app` (or `http://localhost:3000` for local dev)
- **Additional Redirect URLs**:
  - `http://localhost:3000/auth/callback`
  - `https://your-production-domain.vercel.app/auth/callback`

## 3. Configure OAuth Providers (Google, GitHub, Apple)

### Google
1. In Google Cloud Console, create an OAuth 2.0 Web Client ID.
2. Add Supabase's callback URI (`https://<project-ref>.supabase.co/auth/v1/callback`) as an Authorized Redirect URI.
3. Enable **Google** in Supabase **Authentication → Providers** and enter the Client ID & Client Secret.

### GitHub
1. In GitHub Developer Settings → OAuth Apps, register a new OAuth App.
2. Set Authorization callback URL to `https://<project-ref>.supabase.co/auth/v1/callback`.
3. Enable **GitHub** in Supabase **Authentication → Providers** and paste Client ID & Client Secret.

### Apple
1. In Apple Developer, create an App ID and Services ID with Sign In with Apple enabled.
2. Configure the Return URL to `https://<project-ref>.supabase.co/auth/v1/callback`.
3. Generate a private key (`.p8`) and configure **Apple** in Supabase **Authentication → Providers**.

## 4. Verify RLS Isolation

Using two separate authenticated user JWTs in SQL or integration tests, confirm that User A's `select` / `update` / `delete` queries against `vault_items` return zero rows for User B's records.
