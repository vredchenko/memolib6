# ADR 0003: Serve private files by token-authenticated fetch, with short-lived signed links only for opening

- **Date:** 2026-12-25
- **Status:** accepted

## Context

Attachments live in a private Supabase Storage bucket. The web app shows
them in three ways: thumbnails in grids, full images in the detail panel and
in rendered Markdown, and "open in new tab" for any file type, plus an inline
PDF preview.

A plain `<img>`, `<iframe>` or link makes the browser fetch the URL itself,
and the browser cannot attach the user's session token to that request. So a
private file needs some other way to prove the request is allowed.

### What Supabase offers

Checked against the Storage documentation and the local stack on
2026-12-25:

- The documentation lists exactly two ways to read from a private bucket: a
  **signed URL**, or a request with the user's token in the `Authorization`
  header (which is what `download()` in `supabase-js` sends).
- There is **no cookie or session-based access** to Storage URLs, and no
  documented recommendation for `<img>` tags on private buckets.
- **Image transformations (imgproxy) do not change this.** They resize, behind
  the same two access routes. Both `download()` and `createSignedUrl()` take a
  `transform` option. In a signed URL the transform is part of the signed
  token and cannot be altered by whoever holds the link.
- **Signed URLs cannot be revoked one at a time.** The only ways to kill one
  early are to delete, move or rename the object, or to rotate the signing
  key, which kills all of them.
- On the local stack, authenticated responses carry `cache-control: no-cache`
  and an `etag`, so the browser revalidates on every use. Transformations work
  locally when enabled in `config.jsonc`.

### Options considered

**1. Fetch with the session token and render from memory.** The app
downloads the bytes with `download()`, wraps them in an object URL
(`blob:`), and gives that to the `<img>`.

- For: no credential ever appears in a URL; nothing to expire or refresh;
  access follows the session and row-level security at once, so signing out
  or losing access takes effect on the next fetch.
- Against: the whole file is held in memory; no progressive rendering and no
  range requests, so it suits images, not video or very large files; object
  URLs must be revoked or they leak memory; the browser's own image cache is
  bypassed, so the app must cache.

**2. Signed URLs for everything**, signed in a batch when the library loads
and re-signed before they expire.

- For: works anywhere a URL does (`<img>`, CSS, new tab, download); the
  browser streams and decodes natively, including range requests; no bytes
  held in JavaScript; many paths can be signed in one call.
- Against: a signed URL is a bearer credential, so anyone who obtains it can
  read the file until it expires, without signing in; no per-link revocation;
  the token sits in the URL, where it can reach browser history, logs and
  copy-paste; expiry needs upkeep, and a tab left open shows broken images
  unless links are refreshed; every re-signing produces a new URL, which
  misses the browser cache unless the signed URLs are themselves cached.

**3. A service worker that adds the token** to requests for the authenticated
endpoint, leaving `<img>` tags plain.

- For: native loading and caching, no credential in URLs.
- Against: the token has to be handed to the worker and kept fresh; the first
  page load is not yet controlled by the worker; it is harder to debug and to
  test. Too much machinery for what it buys here.

**4. A public bucket with unguessable paths.** Rejected outright: access
would rest on the path staying secret, with no expiry at all.

## Decision

A hybrid of options 1 and 2, chosen by what the browser has to do:

- **Anything shown inline as an image** (thumbnails, the detail panel,
  images in rendered Markdown) is fetched with the session token and shown
  from an object URL. Thumbnails ask for a transformed rendition; if the
  transformation fails (SVG, for one) the original is used.
- **Anything the browser must load by itself** (open in new tab, the inline
  PDF preview) gets a signed URL made at that moment, valid for 60 seconds.
  It is never stored and never signed in advance.

No file has a long-lived URL, and no URL to a file exists until the user asks
to open that file.

## How it is built

- `apps/web/src/api/storage.ts`: upload, remove, `fetchAssetBlob()`,
  `signAssetUrl()` and `openAsset()`.
- `apps/web/src/lib/useAssetUrl.ts`: `useAssetUrl(id, width?)` caches object
  URLs in TanStack Query, keyed by asset and width, never stale (a stored
  file does not change), dropped five minutes after last use and on sign-out.
  A cache listener revokes each object URL when its entry is removed.
  `useSignedAssetUrl(id)` signs on mount and is not cached.
- The bucket is private, with policies on `storage.objects` for the
  `authenticated` role only, in `supabase/migrations/*_storage.sql`.

## Consequences

- An image costs one authenticated request per size, per session, then comes
  from memory. There is no cross-session browser caching of images.
- Thumbnails are fetched when their component mounts, not when scrolled into
  view. The grids already cap how many cards they render at once.
- A signed link, once made, works for 60 seconds for anyone who has it. That
  is the remaining exposure, and it only exists after an explicit click.
- A file opened in a new tab is served from the Storage origin, not the
  app's origin, so an uploaded HTML or SVG file cannot script the app.
- Video or other media that needs streaming would have to use signed URLs
  with a longer life. Nothing in the app needs that yet.
- "Open in new tab" opens a blank tab first and then navigates it, because
  browsers only allow a pop-up directly from the click, and signing is
  asynchronous.

## Revisit when

Supabase adds cookie-based access to Storage; the app gains streamed media;
or sharing (stage 3) needs links that work for people without an account,
which is what signed URLs are for.
