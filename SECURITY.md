# Security

## Reporting a vulnerability

Please report security issues privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability**. Do not open a public issue for security problems.

Include what you found, how to reproduce it, and the impact you expect. We aim to acknowledge reports within a few days.

## How the site is protected

**Data access is enforced by Firestore and Storage security rules**, not by the app. The Firebase web config in this repository is public by design; it grants nothing on its own.

- Polls can only be created by signed-in users, as themselves, starting at zero votes.
- A vote can add at most one vote per option, within the poll's choice limit, and only while the poll is open. Signed-in users can vote once per poll.
- Vote counts, results by place and ballots are validated against each other in the same write, so counts can't be inflated or redirected.
- Ballots are private to the voter. Comment vote badges are checked against the author's ballot.
- Comments require sign-in, can't contain links, and are rate-limited per user. Likes can only change by one, together with the user's own like record.
- Only poll creators can edit or delete their polls; comment authors and poll creators can delete comments.
- Reports are write-only for users.
- Uploads are limited to images under 5 MB in the uploader's own folder.

**Web hardening**
- Content Security Policy limiting scripts, connections and frames to this site, Firebase and Google sign-in
- HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, clickjacking protection (`X-Frame-Options` / `frame-ancestors`, except for the embeddable widget)
- User content is rendered as text by React (no raw HTML)

**Process**
- Security-rules tests (`npm run test:rules`) cover allowed actions and tampering attempts and run in CI on every push and pull request
- Dependabot keeps dependencies up to date
