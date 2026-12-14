# Indian Votes 🇮🇳

**Ask India anything.** Create a poll, share it anywhere, and see where people stand: live, state by state, with the arguments from each side.

🌐 [www.indianvotes.com](https://www.indianvotes.com)

Next.js 15 (pages router) · React 18 · MUI · Firebase (Auth, Firestore, Storage) · Vercel

---

## What it does

### Polls
- **Single choice**, **multiple choice** (with a max-picks limit), **image grid** and **This or That** (two pictures, head to head)
- Options can be **text**, **picture + text** (picture as an icon) or **picture only** (shown large)
- Cover image, category, tags, accent colour, closing time (default 30 days), hidden results
- Anyone can browse and read; voting, commenting, liking, reporting and creating need Google sign-in (one vote per account)
- Live preview while creating, custom share message and link
- Creator dashboard: stats, close/reopen, CSV export, delete

### Profiles and accounts
- One short step after the first Google sign-in: confirm name, pick a unique `@username`, accept the Terms (13+, parental consent under 18)
- Public profile at `/u/<username>`: picture, name, pronouns, bio, location, website, social links (X, Instagram, Facebook, YouTube, LinkedIn, Threads), join date, polls and votes received. Every author name and avatar links to it.
- Settings (`/settings`): edit profile and picture, private birth date and gender, privacy (show my vote on comments, search-engine listing, comments on new polls by default), download my data, delete my account
- Comments can be turned off per poll by its creator
- Profiles are checked by the same AI moderation; usernames are reserved one per person by the security rules

### Legal pages
- Terms of Service, Privacy Policy (DPDP Act 2023), Community Guidelines, Cookie Policy and Contact & Grievances (IT Rules 2021), at `/terms`, `/privacy`, `/guidelines`, `/cookies`, `/contact`
- Before launch, fill in `src/lib/legal.ts`: the Grievance Officer's name (required by the IT Rules), the operator's registered name, postal address and the city for disputes, and make sure the support, privacy and grievance mailboxes exist. Have a lawyer review the texts.

### Smart creation (Gemini)
- While you type a question, the creator suggests a **category and tags** and warns if **a poll asking the same thing already exists**, even when it's worded differently or in Hinglish
- Poll pages show **related polls by meaning**, not just by category

### Results
- Real-time results with atomic, tamper-proof voting
- **Results by state and country**: every vote is added to its state's (or country's) tally using approximate location from the hosting provider. Places with fewer than 3 voters are grouped so no individual vote can be singled out.
- A one-line "biggest split" summary (e.g. *Kerala leans Yes (71%), while Uttar Pradesh leans No (67%)*)

### Discussion
- Comments under every poll, each with a **vote badge** showing which side the author voted for. The badge comes from the author's own ballot, so it can't be faked.
- Likes, the **strongest argument from each side** pinned at the top, a filter by side, and Top/Newest sorting
- Reporting for polls and comments, deletion by authors, and moderation by the poll's creator
- No links in comments, a civility filter, and a limit of one comment per 15 seconds per person
- **Automatic AI moderation** of every comment and poll (text and pictures), in English, Hindi and Hinglish: opinions on any side stay up; hate, threats, abuse, sexual content and spam are hidden

### Sharing
- Share images with live results, generated on the fly (`/api/og/<slug>?format=…`):

  | Format | Size | Use |
  | --- | --- | --- |
  | `card` | 1200×630 | Link previews: WhatsApp, X, Facebook, LinkedIn, Telegram |
  | `square` | 1080×1080 | Instagram / Facebook feed |
  | `story` | 1080×1920 | Instagram / WhatsApp Status |
  | `states` | 1080×1350 | How each state voted |

- Link previews use a compact JPEG (`/api/og-jpg/<slug>`, ~60 KB) at one stable URL per poll, cached at the CDN and pre-rendered when a poll is published or shared, so WhatsApp, X and Facebook get it instantly
- One-tap WhatsApp, X, Facebook, LinkedIn, Telegram, Reddit, email and native share; image sharing through the phone's share sheet
- QR codes and an embeddable live widget (`/embed/<slug>`)

### SEO
- Server-rendered pages with incremental static regeneration; poll pages include the results summary, results by state and the latest comments in their HTML
- `sitemap.xml`, `robots.txt`, canonical `www` URLs, one set of Open Graph/Twitter tags per page
- Structured data: `QAPage` (with answers, vote counts and comments), `BreadcrumbList`, `CollectionPage`, `WebSite` search, `Organization`
- Category landing pages and related polls

## Documentation

| Document | Contents |
| --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Code layout, data model, how voting, results by place and comments work |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Setting up Firebase and Vercel, deploying rules, post-launch SEO checklist |
| [SECURITY.md](SECURITY.md) | How the site is protected and how to report a vulnerability |

## Local development

Requires Node 22 and Java 11+ (for the Firebase emulators). Local development never touches production data.

```bash
npm install
npm run emulators       # terminal 1: Auth, Firestore and Storage emulators (UI at http://127.0.0.1:4000)
npm run dev:emulator    # terminal 2: the app at http://localhost:3000
```

In emulator mode you can, from the browser console:
- sign in without Google: `__ivEmulatorSignIn('Test User', 'test@example.com')`
- vote as if from a given state: `localStorage.setItem('iv-dev-geo', 'IN-MH')`

## Scripts

| Command | Does |
| --- | --- |
| `npm run dev` | App against the production Firebase project |
| `npm run dev:emulator` | App against the local emulators |
| `npm run emulators` | Start the Firebase emulators |
| `npm run typecheck` / `npm run lint` | Static checks |
| `npm run test:rules` | Security-rules tests on the emulators (allowed actions and tampering attempts) |
| `npm run build` | Production build |
| `npm run deploy:rules` | Deploy Firestore and Storage security rules |
| `npm run deploy:functions` | Deploy the Cloud Functions (moderation, delete account, download data) |

Continuous integration (`.github/workflows/ci.yml`) runs the type check, lint and rules tests on every push and pull request. Dependabot opens weekly dependency updates.
