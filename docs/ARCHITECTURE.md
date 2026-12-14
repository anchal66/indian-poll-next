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
    api/og-jpg/[url].ts     JPEG version of share images for link previews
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
  totalVoters, voters[uid], createdAt

polls/{pollId}/votes/{uid}          Ballot of a signed-in voter: { choices: [optionIndex], geo, createdAt }
                                    Private: readable only by that voter.
polls/{pollId}/stats/geo            Results by place: { "IN-MH": { t: voters, c: [votes per option] }, …, last }
polls/{pollId}/comments/{id}        { uid, name, photo, text, choices, likes, createdAt }
polls/{pollId}/commentLikes/{commentId}_{uid}   { uid, commentId }
rate/{uid}                          { lastCommentAt }: comment rate limit
reports/{id}                        { uid, pollId, pollUrl, commentId, reason, note, createdAt }: write-only
```

Option order never changes after a poll is created, so option **indexes** are stable and are used in ballots, comment badges and results by place.

## Voting

`castVote` (in `pollService.ts`) runs one Firestore transaction that:

1. reads the poll and its `stats/geo` document,
2. adds 1 to each chosen option and to `totalVoters` (and the voter's uid to `voters` when signed in),
3. adds the vote to its place's bucket in `stats/geo` and sets `last` to that place,
4. for signed-in voters, writes the private ballot `votes/{uid}`.

The rules check that these writes agree with each other: the ballot lists exactly the options that gained a vote, the place bucket gains exactly the same votes as the poll, and a place bucket can't change without a real vote in the same write. Anonymous voters are limited to one vote per browser; polls can require sign-in for one vote per Google account.

## Results by place

`/api/geo` reads the location headers that Vercel adds to each request (`x-vercel-ip-country`, `x-vercel-ip-country-region`) and returns a key: `IN-<state code>` for India (ISO 3166-2:IN, with legacy codes normalised), a country code for other countries, or `XX` when unknown. Nothing about the visitor is stored except the tally increment.

`summarizeGeo` (in `lib/geo.ts`) turns the buckets into state and country rows, India vs abroad, and groups places with fewer than 3 voters. `biggestSplit` produces the one-line contrast used on the page, in the page description and on the `states` share image.

## Discussion

A comment copies `choices` from the author's ballot; the rules compare it against the ballot, so a badge can't claim a side the author didn't vote for. Comments are written in a batch with `rate/{uid}`, whose rule allows an update only every 15 seconds. A like is a `commentLikes` document plus a `likes` increment in the same batch; the rules allow +1 only while creating your own like document and −1 only while deleting it.

Comments load live (latest 200) on the client. The latest 50 are also fetched at build/revalidation time via REST so they appear in the page HTML and in the `QAPage` structured data.

## Rendering and SEO

Poll, home and category pages use incremental static regeneration and read Firestore through the REST helpers in `lib/firestoreRest.ts`. Once loaded, the client subscribes for live updates. Share tags are set per page with `key`s; `_app.tsx` holds the site-wide defaults that pages replace.

## Share images

`/api/og/<slug>` renders PNGs with `next/og` on the Edge runtime (fonts in `src/assets/fonts`, including Devanagari). Hidden results are never drawn. `/api/og-jpg/<slug>` fetches the PNG from the site itself and re-encodes it as JPEG with `sharp`; poll pages use it for `og:image` because WhatsApp drops large preview images.
