# memolib6 MCP server

Lets an AI agent read a memolib6 library through the
[Model Context Protocol](https://modelcontextprotocol.io). It is a small
program that the agent's client starts on your machine and talks to over
standard input and output.

It signs in to Supabase as one account and reaches the library the way the
web app does, so the same row-level security applies: the agent sees that
account's library and nothing else. Why it is built this way is in
[ADR 0009](../../docs/decisions/0009-mcp-server-acts-as-a-user.md).

## Tools

All of them read; none changes anything.

- `search_memos`: full-text search over titles and bodies, best match first,
  with an excerpt
- `read_memo`: one memo's Markdown text, folder path, tags and attachment
  names
- `list_folder`: the folders and memos inside a folder, or the top of the
  library
- `list_tags`: every tag, with how many memos carry it
- `list_memos_by_tag`: the memos carrying a tag

Memos in the Trash are left out. Attachments are named but their contents
are not served.

## Configuration

Four environment variables, all required:

- `MEMOLIB6_URL`: where Supabase is. `http://127.0.0.1:54321` for the
  development stack, `http://localhost:8600` for the quick-start stack.
- `MEMOLIB6_PUBLISHABLE_KEY`: the publishable (anon) key, the one the web
  app uses. Never the secret key: it bypasses row-level security, and the
  server has no use for it.
- `MEMOLIB6_EMAIL` and `MEMOLIB6_PASSWORD`: the account to act as.

The password sits in your MCP client's configuration, on your machine. Give
the server an account whose library you are content for the agent to read.

## Connecting a client

Any MCP client that can start a local program can use it. You need
[Bun](https://bun.sh) and a clone of this repository with `bun install` run.
Most clients take a block like this in their configuration:

```json
{
  "mcpServers": {
    "memolib6": {
      "command": "bun",
      "args": ["/path/to/memolib6/packages/mcp/src/main.ts"],
      "env": {
        "MEMOLIB6_URL": "http://127.0.0.1:54321",
        "MEMOLIB6_PUBLISHABLE_KEY": "<publishable key>",
        "MEMOLIB6_EMAIL": "owner@example.com",
        "MEMOLIB6_PASSWORD": "local-dev-password"
      }
    }
  }
}
```

The server signs in when the first tool is called. A wrong password or
address comes back as that tool's error.

## Packaged forms

The server is not published yet. It can be built in the two forms it will be
published in:

- **npm package:** `bun run build` in this directory writes `dist/main.js`,
  one file that runs under Node; `bun pm pack` makes the tarball.
- **Container image:** from the repository root,
  `docker build -f packages/mcp/Dockerfile -t memolib6-mcp .`. A client
  starts it with `docker run -i --rm` and the four variables passed through
  with `-e`. To reach a stack on the same machine the container needs the
  host's network (`--network host`).

The release workflow builds the npm package on every pull request and
attaches it to each GitHub release. The "MCP server image" workflow builds
the image when started by hand. `--version` prints the project version.

## Layout

- `src/library.ts`: the read operations, as plain functions over a signed-in
  Supabase client. Nothing in it knows about MCP.
- `src/tree.ts`: lookups over the library as the database returns it
  (paths, folder contents, tags).
- `src/tools.ts`: the tools, defined over `library.ts` and not over a
  transport.
- `src/main.ts`: the entry point; configuration, sign-in and standard
  input and output.

## Tests

- `bun test` from the repository root runs the unit tests, which need no
  database.
- `bun run test:mcp` starts the real server as a process and uses it as two
  accounts, to check that neither can find, read or list the other's memos.
  It needs the local stack running with the demo seed
  (`bun run db:start`), and reads the publishable key from the repository's
  `.env` unless `MEMOLIB6_PUBLISHABLE_KEY` is set.
  Set `MEMOLIB6_MCP_SERVER` to a command line to test a built form instead
  of the source, for example `node packages/mcp/dist/main.js`.
