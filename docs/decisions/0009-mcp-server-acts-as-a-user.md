# ADR 0009: The agent interface is memolib6's own MCP server, acting as a signed-in user

- **Date:** 2026-12-25
- **Status:** accepted

## Context

An AI agent should be able to use a memolib6 library: search it, read memos,
and later write to it. The Model Context Protocol (MCP) is how agents are
given tools, so the agent interface is an MCP server.

Two things constrain how it is built:

- memolib6 has no API server. The web app talks to Supabase through
  `supabase-js`, and the rules live in Postgres: row-level security scopes
  every row to its owner, and multi-row operations are functions.
- An agent must see exactly what the account it acts for can see, and
  nothing else. A second place to enforce that would be a second place to get
  it wrong.

The plan first named Supabase's own MCP server for this. That was a
misreading of what it is for.

## Options

- **The Supabase CLI.** A development tool: it runs the local stack, applies
  migrations and generates types. It has no part in operating the app.
- **Supabase's MCP server.** Also a development tool. It gives a coding
  agent the project: list tables, run SQL, read logs, apply migrations. It
  can be limited to one project and to read-only, where SQL runs as a
  read-only Postgres user. It connects as a database role, not as a
  memolib6 account, so the per-owner policies do not confine it to one
  person's library; and it speaks in tables and SQL, not memos and folders.
  It suits an agent helping to develop memolib6, not one using a library.
  The self-hosted version has no OAuth and is not meant to face a network.
- **Our own MCP server in a Supabase Edge Function.** Supabase documents
  this: the function hosts the server over HTTP, and Supabase Auth acts as
  the OAuth 2.1 server, so a remote client signs in as a user and the tools
  get a client scoped to that user. It needs the edge runtime in the stack,
  asymmetric signing keys, a consent screen in the web app, and parts of it
  are still marked alpha. It is also the nearest thing to an API server this
  project would have.
- **Our own MCP server as a local process (chosen).** A small program the
  MCP client starts on the user's machine and talks to over standard input
  and output. It signs in to Supabase as the user and calls the same REST
  interface and Postgres functions the web app calls.

## Decision

The agent interface is a package in this repository, `packages/mcp`: an MCP
server that runs under Bun as a local process, started by the MCP client.

- **It acts as a user.** It signs in through Supabase Auth with an account's
  credentials, taken from its environment, and uses `supabase-js` with that
  session. It never holds the service role key. Row-level security applies
  to the agent exactly as it does to the browser.
- **It adds no logic of its own.** Tools are thin wrappers over what the
  database already offers: `search_memos()`, `hydrate()`, single-row reads
  through the REST interface. It shares the generated database types with
  the web app, not the web app's data layer, which is tied to the browser
  session and the query cache.
- **Tools are about memos, not tables.** Search the library, read a memo,
  list a folder, list tags and the memos under a tag. No tool runs
  arbitrary SQL.
- **Reading comes first; writing is optional and off by default.** Read
  tools are always offered. Write tools (create and edit a memo, tag, move,
  trash) come in stage 3 and are offered only when the person running the
  server turns them on with a setting. A server started without it does not
  list them.
- **Tools are kept apart from the transport.** The tool definitions do not
  know they are served over standard input and output, so the same ones can
  later be served from an Edge Function.

## Consequences

- Nothing new is hosted. The quick-start stack is unchanged, and the "no
  custom API server" rule holds: the server is a client of Supabase, like
  the web app.
- An account's password sits in the MCP client's configuration on the
  user's machine. That is acceptable for a local tool and is the main reason
  to move to OAuth if the server is ever offered remotely.
- Only clients that can start a local process can use it. Hosted agents that
  connect to a URL cannot.
- The write setting is the only thing keeping a read-only agent read-only.
  The agent is signed in as the user, and the user's policies allow writes,
  so the database would not refuse one. Enforcing read-only in Postgres as
  well (a restricted role, or a token claim the policies check) is a
  question for when write tools are built.
- What an agent reads from a memo is content, and may contain text written
  to steer it. With read tools alone the damage is limited to what the agent
  says; with write tools it is not. This is one more reason writes are off
  unless asked for.
- Database tests already prove that one account cannot read another's rows.
  The server needs its own test that it reaches the database as a user and
  not by some wider route.

## Revisit when

The server should be reachable without running anything locally, or by
agents that only connect to a URL. The Edge Function with Supabase Auth as
the OAuth server is then the route, and gets its own record.
