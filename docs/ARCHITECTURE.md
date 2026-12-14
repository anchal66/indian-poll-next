# Architecture

Indian Votes is a Next.js (pages router) app deployed on Vercel. All data lives in Firebase: Auth for Google sign-in, Firestore for polls, votes and comments, and Storage for uploaded images. There is no custom backend: the browser talks to Firestore directly, and **Firestore security rules are the backend**. Every write is validated there.

## Code layout

```
src/
  pages/
    index.tsx               Home feed (ISR, 60 s)
    [url].tsx               Poll page (ISR, 30 s): voting, results by state, discussion
    create.tsx              Poll creator
    mypolls.tsx             Creator dashboard
    category/[slug].tsx     Category landing pages (ISR)
    embed/[url].tsx         Embeddable widget (server-rendered)
    sitemap.xml.tsx         Sitemap
    api/og/[url].tsx        Share images (Edge runtime, PNG)
    api/og-jpg/[url].tsx    JPEG link-preview card (Node runtime)
    api/assist.ts           Poll-creation assistant (Gemini)
    api/geo.ts              Visitor's approximate location key (Edge runtime)
  components/               PollVoting, PlaceResults, PollDiscussion, ShareDialog, PollCard, …
  services/
    pollService.ts          Create/read polls, the vote transaction, ballots, results by place
    commentService.ts       Comments, likes, reports
    authService.ts          Google sign-in (popup with redirect fallback)
    uploadService.ts        Image compression + upload to Storage
  lib/
    firebase.ts             Firebase client setup (emulator-aware)
    firestoreRest.ts        Firestore REST reads for server rendering and the Edge runtime
    pollUtils.ts            Shared helpers (normalising polls, percentages, colours, URLs)
    geo.ts                  Location keys, state names, results-by-place aggregation
  types/poll.ts             Poll types, categories
functions/                  Cloud Functions: automatic moderation of polls and comments
firestore.rules             Firestore security rules
storage.rules               Storage security rules
tests/                      Security-rules tests (run on the emulators)
```

## Data model (Firestore)

```
polls/{pollId}
  title, description, url (slug), creatorUid, creatorName, creatorPhoto,
  type, options[{ id, text, imageUrl?, votes }], maxChoices, requireSignIn,
  resultsVisibility, endsAt, closed, category, tags, accent,
  totalVoters, voters[uid], createdAt,
  mod ('ok' | 'hidden'), modCategory, modReason        (set by moderation only)

polls/{pollId}/votes/{uid}          Ballot of a signed-in voter: { choices: [optionIndex], geo, createdAt }
                                    Private: readable only by that voter.
polls/{pollId}/stats/geo            Results by place: { "IN-MH": { t: voters, c: [votes per option] }, …, last }
polls/{pollId}/comments/{id}        { uid, name, photo, text, choices, likes, createdAt, mod, modCategory, modReason }
                                    Public once mod == 'ok'; until then (or if hidden) only the author can read it.
polls/{pollId}/commentLikes/{commentId}_{uid}   { uid, commentId }
rate/{uid}                          { lastCommentAt }: comment rate limit
reports/{id}                        { uid, pollId, pollUrl, commentId, reason, note, createdAt }: write-only
pollVectors/{pollId}                { pollId, embedding (768-d vector), createdAt }: similar polls
moderation/{id}                     Log of hidden content (written by moderation, read in the console only)
```

Option order never changes after a poll is created, so option **indexes** are stable and are used in ballots, comment badges and results by place.

## Voting

`castVote` (in `pollService.ts`) runs one Firestore transaction that:

1. reads the poll and its `stats/geo` document,
2. adds 1 to each chosen option and to `totalVoters` (and the voter's uid to `voters` when signed in),
3. adds the vote to its place's bucket in `stats/geo` and sets `last` to that place,
4. for signed-in voters, writes the private ballot `votes/{uid}`.

The rules check that these writes agree with each other: the ballot lists exactly the options that gained a vote, the place bucket gains exactly the same votes as the poll, and a place bucket can't change without a real vote in the same write. Every vote needs sign-in, so each Google account votes once per poll; reading stays open to everyone. (`requireSignIn` is always true on new polls and no longer read.)

## Results by place

`/api/geo` reads the location headers that Vercel adds to each request (`x-vercel-ip-country`, `x-vercel-ip-country-region`) and returns a key: `IN-<state code>` for India (ISO 3166-2:IN, with legacy codes normalised), a country code for other countries, or `XX` when unknown. Nothing about the visitor is stored except the tally increment.

`summarizeGeo` (in `lib/geo.ts`) turns the buckets into state and country rows, India vs abroad, and groups places with fewer than 3 voters. `biggestSplit` produces the one-line contrast used on the page, in the page description and on the `states` share image.

## Discussion

A comment copies `choices` from the author's ballot; the rules compare it against the ballot, so a badge can't claim a side the author didn't vote for. Comments are written in a batch with `rate/{uid}`, whose rule allows an update only every 15 seconds. A like is a `commentLikes` document plus a `likes` increment in the same batch; the rules allow +1 only while creating your own like document and −1 only while deleting it.

Comments load live (latest 200) on the client. The latest 50 are also fetched at build/revalidation time via REST so they appear in the page HTML and in the `QAPage` structured data.

## Smart creation (Gemini)

`/api/assist` (Node) requires a Firebase ID token (verified with Google's public keys) and is throttled per user. For the question, description and options it:

1. creates a 768-dimension embedding with `gemini-embedding-2` (`SEMANTIC_SIMILARITY`),
2. finds the nearest polls with Firestore vector search on `pollVectors` and returns those with cosine similarity ≥ 0.78,
3. asks `gemini-3.5-flash-lite` for a category (constrained to the fixed list by a response schema) and up to four tags.

The poll text is treated as data in the prompt, and the output is validated. When a poll is published, the client stores its embedding in `pollVectors/{pollId}` (rules: only the poll's creator, only alongside the poll). Poll pages use stored vectors to pick related polls, so page rendering never calls Gemini. The API key lives only in the server environment.

## Moderation

Every new comment and poll, and every edit to a poll's text or pictures, is checked by Cloud Functions in `functions/` (Firestore triggers in `asia-south1`). They call Gemini 3.5 Flash-Lite on Vertex AI in Mumbai (global endpoint as fallback) with the function's own service identity, so no API key is involved.

- The guidelines in `functions/moderate.js` allow political opinions and criticism of public figures from any side, and hide hate against groups, threats, harassment (including sexual or obscene abuse of anyone), sexual content, self-harm encouragement, spam and illegal content. When unsure, the model allows. The content is passed as data and the answer is constrained by a JSON schema.
- **Comments** are written without a `mod` field. Rules make them readable only by their author until the function sets `mod: 'ok'` (usually 1–2 s) or `mod: 'hidden'` with a reason the author sees.
- **Polls** are public immediately and get `mod: 'hidden'` if they break the guidelines; their page then says the poll was removed (the creator sees the reason), they drop out of every list, the sitemap and previews, and voting and commenting stop. Pictures are checked at low detail.
- Clients can never write `mod*` fields (rules). If the model is unavailable, the trigger retries for 30 minutes, then lets the item through marked `modUnchecked`.
- Hidden items are logged in `moderation`. To restore one, set `mod: 'ok'` in the console; to keep a poll hidden even if it's edited, set `modLocked: true`.

## Rendering and SEO

Poll, home and category pages use incremental static regeneration and read Firestore through the REST helpers in `lib/firestoreRest.ts`. Once loaded, the client subscribes for live updates. Share tags are set per page with `key`s; `_app.tsx` holds the site-wide defaults that pages replace.

## Share images

Layouts live in `src/lib/og/render.tsx` (`next/og`, fonts in `src/assets/fonts` including Devanagari). Hidden results are never drawn.

- `/api/og/<slug>` (Edge) returns PNGs for the Share dialog and downloads.
- `/api/og-jpg/<slug>?format=card` (Node) renders and compresses to JPEG in one step; it is the page's `og:image`. Poll photos are first downloaded in parallel and shrunk to thumbnails (an image that is slow, broken or not a public `https` link is left out), which keeps a fresh render to a few seconds. It has one canonical URL per poll (other query strings redirect to it) and is cached with `stale-while-revalidate`, so crawlers get a cached image instead of waiting for a render.
