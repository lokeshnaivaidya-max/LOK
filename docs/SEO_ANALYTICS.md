# SEO and privacy-preserving GA4

Technical SEO: the build prerenders the 11 public indexable pages, emits canonical metadata, JSON-LD, sitemap.xml, robots.txt and llms.txt, and emits noindex shells for private routes. Production keeps the existing Search Console HTML verification file. Submit `https://lok-snowy.vercel.app/sitemap.xml` in the existing URL-prefix Search Console property and inspect the homepage; indexing is not guaranteed by submission.

## GA4 activation

The previous browser Google tag is retired. Do not add gtag, Tag Manager, Google-hosted JavaScript, Google connection origins, or tracking cookies to the vault site. The CSP remains unchanged. Instead the browser sends a credential-free request to a first-party endpoint only after a fresh version-2 opt-in on a canonical, signed-out public page without a query or fragment. No private pages or generator, advertising, account identifiers, IP/location/referrer/URL parameters, browser headers, or persistent analytics IDs are forwarded to Google. A document-only random handle is transformed with a purpose-specific HMAC before forwarding a standard page_view with canonical title and URL.

Activation requires an authorized Google Analytics admin and Vercel project admin:

1. In GA4 Admin > Data streams, open the LOK web stream `G-R8QMKMTLV4`, then Measurement Protocol API secrets. Create a dedicated secret named `LOK production server`. Do not paste the secret into a conversation, issue, code, or browser environment variable.
2. In Vercel Project Settings > Environment Variables, enter the secret as server-only `LOK_GA4_API_SECRET` for Production only. Redeploy. The endpoint fails closed when unconfigured or when persistent rate limiting is unavailable.
3. Signed out, open the canonical homepage without parameters, choose optional analytics consent; navigate to Help. Verify page_view events in the GA4 reports. Reject analytics, repeat navigation, and confirm no further events. Confirm no Google script requests in the browser and no analytics on /auth, /vault, /settings, /onboarding, /generator or previews. Revoke the secret or remove the environment variable to disable forwarding immediately on redeploy.

GA4 Measurement Protocol is a limited server-side integration, not a full browser tag. Traffic counts are the purpose; unique users, sessions, demographics, acquisition, engagement and realtime reporting are not reliable or complete with this intentionally minimal data. Normal Google responses alone do not prove report ingestion. No live Google delivery is claimed until the GA4 property and deployment secret are verified.
