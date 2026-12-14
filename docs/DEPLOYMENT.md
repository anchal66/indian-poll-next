# Deployment

Production runs on **Vercel** (Next.js) with the **Firebase** project `indianvotes-app` (Firestore in `asia-south1`, Mumbai). Pushing to `main` deploys to production.

## Firebase project setup

These steps are needed only for a new project; `indianvotes-app` is already set up.

1. Create a project in the [Firebase console](https://console.firebase.google.com) and add a **Web app**.
2. **Authentication** → Sign-in method → enable **Google**. Under *Settings → Authorized domains* add `indianvotes.com` and `www.indianvotes.com`.
3. **Firestore** → create the database in production mode (`asia-south1` for Indian users).
4. Upgrade to the **Blaze** plan and enable **Storage** (needed for image uploads). Set a budget alert under *Usage and billing*.
5. Put the web-app config in `src/lib/firebase.ts` (defaults) or in environment variables, see [`.env.example`](../.env.example).
6. Point `.firebaserc` and the `deploy:rules` script at the project and deploy the security rules:

   ```bash
   npm run test:rules     # must pass first
   npm run deploy:rules
   ```

The Firebase web config (API key included) is public by design: it identifies the project, and the security rules decide what anyone can do. Never commit service-account keys or other secrets.

## Vercel

- Framework preset: Next.js; Node version comes from `engines` in `package.json` (22.x).
- Server functions run in Mumbai (`bom1`, set in `vercel.json`), next to Firestore and Storage in `asia-south1`.
- Environment variables:
  - `GEMINI_API_KEY` (Production): enables the poll-creation assistant. Use a key created for this project in [Google AI Studio](https://aistudio.google.com/apikey), ideally restricted to the Generative Language API. Without it the assistant is off and everything else works.
  - Firebase settings are optional (defaults point at `indianvotes-app`); variables set in Vercel override the defaults.
- Optional: set `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=www.indianvotes.com` so sign-in runs through the `/__/auth` proxy on our own domain. This makes redirect sign-in reliable in Safari and in Instagram/Facebook/WhatsApp in-app browsers. Before switching, add `https://www.indianvotes.com/__/auth/handler` to the OAuth client's *Authorized redirect URIs* in Google Cloud Console → APIs & Services → Credentials.

## Vector index

"Similar polls" uses Firestore vector search on `pollVectors.embedding` (768 dimensions, cosine). The index is defined in `firestore.indexes.json`; deploy it to a new project with:

```bash
npx firebase-tools@13 deploy --only firestore:indexes --project <project-id>
```

## Order of a release that changes data or rules

When a change adds new Firestore writes (new collections, new fields checked by rules):

1. Run `npm run test:rules`.
2. Deploy the rules: `npm run deploy:rules`.
3. Then push the code to `main`.

Rules must be live before the new client code, otherwise the new writes are rejected.

## Link previews

Crawlers give up after a few seconds and then show the site icon instead. Each poll therefore has one stable preview URL (`/api/og-jpg/<slug>?format=card`) that is cached at the CDN (`stale-while-revalidate`), pre-rendered when the poll is published and whenever its Share dialog opens. Apps cache previews per link: a link shared before a fix keeps its old preview in that app, while new shares (or the same link with different UTM parameters) pick up the new image.

## After launch: SEO checklist

1. Verify `https://www.indianvotes.com` in [Google Search Console](https://search.google.com/search-console) and submit `https://www.indianvotes.com/sitemap.xml`.
2. Use *URL Inspection* on a few poll pages and request indexing.
3. Check link previews with the [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/) (use *Scrape Again* after changes) and the [Rich Results Test](https://search.google.com/test/rich-results).

## Moderation

Reports land in the `reports` collection. Review them in the Firebase console (Firestore → `reports`), then delete the offending comment or poll from the console. Poll creators can also remove comments on their own polls from the poll page.
