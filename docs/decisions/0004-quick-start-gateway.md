# ADR 0004: The quick-start stack uses one Caddy server as gateway and web server

- **Date:** 2026-12-25
- **Status:** accepted

## Context

`quickstart/compose.yaml` lets someone try memolib6 without the Supabase CLI
or a JavaScript toolchain. It is based on Supabase's self-hosted Docker
Compose setup, cut down to the services the app calls: Postgres, Auth,
the REST interface, Storage and its image resizer.

The official setup puts an API gateway (Envoy, or Kong) in front of those
services. The gateway routes `/auth/v1`, `/rest/v1`, `/storage/v1` and half
a dozen other paths, translates the newer API key formats into role tokens,
answers CORS preflights, and protects Studio with basic authentication. Its
configuration is about 1,700 lines and assumes services this stack does not
run (Realtime, Edge Functions, analytics, the connection pooler).

Separately, the web app has to be served by something, and it has to learn
the Supabase URL and public key.

## Decision

One Caddy container does both jobs, with a configuration of about 40 lines:

- It serves the built web app, falling back to `index.html` for deep links.
- It forwards `/auth/v1/*`, `/rest/v1/*` and `/storage/v1/*` to the three
  services, stripping the prefix.
- It answers `/config.js` with the public key, taken from the environment
  when the container starts. The app uses the page's own origin as the
  Supabase URL.

Studio is not routed through it. It is an optional compose profile, bound to
localhost.

## Reasons

- **One origin.** The app and the APIs share a host and port, so there is no
  CORS to configure and one address to document.
- **The gateway's other jobs are not needed here.** The stack uses the
  classic key format, where the public key is itself a token naming the
  `anon` role. PostgREST and Storage verify tokens themselves; nothing needs
  translating. Access control is row-level security in the database, not
  the gateway: a request with no key at all gets the same refusal as one
  with the public key.
- **Small enough to read.** A person evaluating the project can see every
  route in one screen.
- **The image holds no secrets and no configuration.** The key is supplied
  at start, so the same image works for any installation.

## Consequences

- This departs from the official self-hosted layout. A Supabase feature that
  depends on gateway behaviour would need the route or behaviour added here.
- The gateway does not check that an API key is present, which the official
  gateways do. That check is a convenience, not a security boundary, but it
  means this stack answers unauthenticated requests with a database
  permission error where the official one answers 401 at the edge.
- The key formats introduced after the classic ones (publishable and secret
  keys) are not supported; they need the gateway's translation.
- No TLS, no email delivery, localhost only. The stack is for trying the
  app, not for hosting it.
- Studio, when enabled, has no login. It is reachable only from the machine
  itself, which is the same exposure as the Supabase CLI's local stack.
- Checked on rootless Podman 4.9 through `docker compose`: a from-scratch
  copy builds and starts, the functional browser tests pass against it in
  Chromium, and a second `up` changes nothing. Docker itself is untested.

## Revisit when

The app starts using Realtime or Edge Functions, the newer key formats
become mandatory, or the stack is meant to face a network.
