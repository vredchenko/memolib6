# ADR 0010: Tools outside the browser share one library of operations; the MCP server is the first, a command-line client the next

- **Date:** 2026-12-25
- **Status:** accepted

## Context

[ADR 0009](0009-mcp-server-acts-as-a-user.md) gave memolib6 an MCP server.
Building it raised questions about what sits around it:

- how the server reaches people, and whether it is tied to one vendor's
  client;
- whether to ship a client-specific plugin beside it;
- whether memolib6 should have a command-line client, and if so whether the
  MCP server should be a wrapper around it;
- where work belongs that neither Supabase nor a browser does well: exporting
  a whole library, importing one, converting a memo to HTML or PDF.

memolib6 has no API server, so such work has only three places to live: the
browser, a program on the user's machine, or a Supabase Edge Function.

## Options

**How the MCP server and a command-line client relate**

- **The server wraps the command-line client.** One implementation, but every
  tool call starts a process and parses its text output, and errors have to
  survive a round trip through an exit code and a stream.
- **The command-line client wraps the server.** The client would speak MCP to
  reach its own code.
- **Both sit on one library of operations (chosen).** The operations are
  plain functions over a signed-in Supabase client. The server and the
  command-line client are thin front ends that turn tool calls, or arguments,
  into calls to them.

**Where export, import and conversion go**

- **In the browser.** Awkward: large downloads, no file system, and
  conversion libraries shipped to every visitor.
- **In Edge Functions.** Server-side code inside Supabase. Right for what
  must happen without the user's machine: a public link that renders a
  shared memo, a webhook, a scheduled job, a download button in the web app.
  It adds the edge runtime to the stack, and it is the nearest thing to an
  API server this project would have.
- **In a command-line client (chosen for these).** Right for what a person
  does on their own machine with their own files. It signs in as the user,
  so the same row policies apply, and it can read and write the local file
  system.

**A plugin for one MCP client**

- **Ship one beside the server.** It would register the server with that
  client and perhaps add instructions for using it. It ties a
  vendor-neutral piece to one vendor, and it has nothing to install until
  the server is published.
- **Not yet (chosen).**

## Decision

- **The MCP server is vendor-neutral and stays so.** MCP is an open
  protocol; any client that can start a local program can use the server.
  Its README shows the configuration block clients share. No client-specific
  plugin is shipped. That is looked at again once the server is published.
- **Operations live apart from front ends.** `packages/mcp/src/library.ts`
  holds what can be done with a library and knows nothing about MCP. When a
  second front end exists, that code moves to a package of its own that both
  depend on. Until then it stays where it is.
- **A command-line client is planned, in stage 3**, as that second front
  end. It is where export, import and conversion go, and it may do things
  the web app does not.
- **Edge Functions are kept for work that must run server-side**: sharing by
  public link is the first candidate. Using them is a decision of its own,
  recorded when it is made.
- **The server is distributed in two forms: an npm package and a container
  image.** Both are built from the same source. The npm package is one
  bundled file that runs under Node, so it needs neither Bun nor a clone;
  the image carries Bun. A workflow builds both and publishes neither: it is
  started by hand until versioning and release are in place.

## Consequences

- An agent, a script and, later, a person at a terminal reach the library by
  the same code and under the same policies. A rule is enforced once, in the
  database.
- The command-line client and the MCP server will need the same sign-in and
  configuration. Today that is four environment variables; a client used by
  hand will want something better than a password in the environment.
- There is no single marketplace for MCP servers. Publishing means an npm
  package and an image that clients start by command, and optionally a
  listing in a registry. Until then the server runs from a clone.
- The generated database types are imported from the web app by relative
  path. The move to a shared package is the moment to give them a home of
  their own.
- Nothing here is versioned yet. The packaging workflow produces artefacts
  at version 0.0.0.

## Revisit when

The command-line client is started (extract the shared package then), or the
server is published (decide then whether a client plugin earns its place).
