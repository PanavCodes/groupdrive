# Groupify Page Harvest — Auth States (`Sign In` / `Logged-In` / `Log Out` / User Exposure)

- **Source Evidence:** `#navUserBtn`, `#userMenu`, `#loginMod`, `index.js` (`syncUserButtons`, `initUserMenu`, `logoutUser`), `/how/` & `/about/` headers, and `/wp-sitemap-posts-groupify_users-1.xml`
- **Captures:** `references/captures/groupify-adoption/home/1440-login-modal-signin-error.png`, `390-login-modal.png`
- **Observed DOM & Security Notes:**
  - Client-only `localStorage.getItem("groupify_user")` stores `{ name, phone, city }` in browser `localStorage` with NO cryptographic server session cookie verification for header display.
  - Critical privacy flaw: `/wp-sitemap.xml` -> `/wp-sitemap-posts-groupify_users-1.xml` (`200 OK`) publicly exposes **380 URLs** under `/groupify_users/<slug>/`.
  - When signed in on `/`, `syncUserButtons()` wires `btn.onclick = logoutUser`, conflicting with `initUserMenu()` so clicking the user pill immediately logs out and reloads `/` rather than opening a workspace menu.
  - On subpages (`/how/`, `/about/`, `/home/contact/`), `#loginMod` is omitted completely so `Sign In` is a dead button.

| Feature/section | How it behaves | Why it works for the user | Flaw seen | GroupDrive target route/component | Decision (take / improve / skip) | Priority |
|---|---|---|---|---|---|---|
| Consistent Header Sign-In across all pages | `/` opens `#loginMod`; subpages silently fail (`#loginMod` missing) | Users expect Sign In to work cleanly from every route | Complete breakdown on `/how`, `/about`, `/contact`, `/cars/*` | `components/layout/SiteHeader.tsx` (`<Link href="/login">` already works everywhere!) | **already done** (keep consistent everywhere; test on all routes) | P0 |
| Signed-in Header Personalisation & Logout | Shows user label in header; dropdown menu intended but hijacked by `onclick=logoutUser` | Gives immediate recognition of signed-in account & access to profile/logout | Storing user JSON in `localStorage`; clicking name forces instant logout & reload; zero dashboard | `SiteHeader.tsx`, `MobileNavSheet.tsx`, `app/(buyer)/dashboard/page.tsx`, `app/api/auth/logout/route.ts` | **already done / improve** (add clean explicit Header Sign Out button or compact Account popover alongside Dashboard link without breaking existing `a` link!) | P1 |
| Phone OTP login & privacy hygiene | MSG91 widget; client `localStorage` session; 380 user slugs exposed in public XML sitemap | Passwordless +91 login fits Indian car buyers | Exposing user records in XML sitemap violates DPDP privacy; `/D/g` phone regex bug; client-trusted auth | `lib/auth/otp.ts`, `lib/auth/session.ts`, `lib/privacy/crypto.ts`, `app/sitemap.ts` (never list user handles/pages!) | **already done** (never expose users in sitemap; keep server-side `user_sessions` + HMAC/AES + 6-digit OTP) | P0 |
