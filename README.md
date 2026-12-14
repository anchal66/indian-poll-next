# Indian Votes 🇮🇳

Create and share polls with live results — [www.indianvotes.com](https://www.indianvotes.com)

Next.js 14 (pages router) · MUI · Firebase (Auth, Firestore, Storage) · `next/og` share images

## Features

**Poll types**
- **Single choice** and **multiple choice** (with a max-choices limit)
- **Image polls** — a grid of pictures
- **This or That** — two pictures head-to-head with a VS badge
- Any option can be **text**, **picture + text** (picture shown as an icon) or **picture only** (shown large).
  When every option is a picture the poll automatically becomes a picture grid.

**Creating**
- Drag-and-drop / paste / click image uploads, compressed in the browser and stored in Firebase Storage
- Cover image, category, tags, accent colour
- Closing time (1h … 30 days or custom), **hidden results** (after voting / after closing), optional Google sign-in to vote
- Live preview while you build, custom share message and link, availability check for the link

**Voting & results**
- Atomic voting (Firestore transactions) with **real-time results**, animated bars, leader badge, “Your vote” marker, % ⇄ count toggle
- Confetti + an “I voted for …” share prompt after voting
- Creator dashboard: stats, close/reopen, CSV export, delete (also removes uploaded images)

**Sharing**
- Auto-generated share images with live results in three formats (`/api/og/<slug>?format=card|square|story`):
  1200×630 link card (WhatsApp, X, Facebook, LinkedIn, Telegram), 1080×1080 post, 1080×1920 story
- One-tap WhatsApp, X, Facebook, LinkedIn, Telegram, Reddit, Email, native share
- **Share image** sends the actual picture through the phone’s share sheet (Instagram / WhatsApp Status)
- QR code download, embeddable live widget (`/embed/<slug>`), UTM-tagged links per network

**SEO**
- Poll, home and category pages are server-rendered with incremental static regeneration
- `sitemap.xml` (polls, categories, images), `robots.txt`, canonical URLs on `www`
- JSON-LD: `QAPage`, `BreadcrumbList`, `CollectionPage`/`ItemList`, `WebSite` + sitelinks `SearchAction`, `Organization`
- Category landing pages (`/category/cricket` …), related polls, server-rendered results summary for snippets

## Local development (no production data touched)

Requires Node 18+ and Java 11+ (for the Firebase emulators).

```bash
npm install
npm run emulators       # terminal 1 – Auth, Firestore & Storage emulators (UI on http://127.0.0.1:4000)
npm run dev:emulator    # terminal 2 – app on http://localhost:3000
```

In emulator mode you can sign in without the popup from the browser console: `__ivEmulatorSignIn('Test User')`.

## Setting up a Firebase project

1. Create a project in the [Firebase console](https://console.firebase.google.com) and add a **Web app**.
2. **Authentication** → enable **Google**. Under *Settings → Authorized domains* add `indianvotes.com` and `www.indianvotes.com`.
3. **Firestore** → create a database (production mode).
4. **Storage** → enable it (requires the **Blaze** pay-as-you-go plan; the free allowance covers small sites).
5. Copy `.env.example` to `.env.local` (and to your Vercel project settings) and fill in the web-app config:

   ```
   NEXT_PUBLIC_SITE_URL=https://www.indianvotes.com
   NEXT_PUBLIC_FIREBASE_API_KEY=...
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=www.indianvotes.com   # served via the /__/auth proxy in next.config.mjs
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
   NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
   NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
   NEXT_PUBLIC_FIREBASE_APP_ID=...
   ```

   Using your own domain as `authDomain` keeps Google sign-in working in Safari and in the in-app browsers of
   Instagram/Facebook/WhatsApp. Add `https://www.indianvotes.com/__/auth/handler` to the OAuth client’s
   *Authorized redirect URIs* in Google Cloud Console → APIs & Services → Credentials.
6. Point `.firebaserc` at the new project and deploy the security rules (`npm run deploy:rules` for `indianvotes-app`):

   ```bash
   npx firebase-tools@13 deploy --only firestore:rules,storage --project <your-project-id>
   ```

## Security rules

`firestore.rules` lets anyone read polls, but writes are tightly validated:
- creators can only create polls as themselves, starting from zero votes, with 2–12 options
- a vote may only add 1 vote per option, between 1 and `maxChoices` in total, increment `totalVoters` by exactly one,
  add only the voter’s own uid, and is rejected once the poll is closed or past its end time
- only the creator can close/reopen or delete; nobody can rewrite options or vote counts

`storage.rules` allows public reads and owner-only uploads of images under 5 MB at `polls/<uid>/…`.

## SEO checklist after deploying

1. Verify `https://www.indianvotes.com` in [Google Search Console](https://search.google.com/search-console) and submit `https://www.indianvotes.com/sitemap.xml`.
2. Use *URL Inspection* on a few poll pages and request indexing.
3. Check share previews with the [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/) and the [Rich Results Test](https://search.google.com/test/rich-results).
