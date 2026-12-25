# Decisions

Architecture decision records, one file per decision, numbered in order.
A record is not edited once accepted; a later record supersedes it.

- [0001: Use the classic local Supabase stack](0001-classic-local-supabase-stack.md)
- [0002: Rels reference an entity registry table](0002-entity-registry-for-rels.md)
- [0003: Serve private files by token-authenticated fetch](0003-private-assets-without-long-lived-urls.md)
- [0004: The quick-start stack uses one Caddy server as gateway and web server](0004-quick-start-gateway.md)
- [0005: Multi-user by an owner on every row, enforced by policies and by foreign keys](0005-multi-user-ownership.md)
- [0006: The UI library builds on Radix primitives with its own CSS](0006-ui-library-on-radix-primitives.md)
- [0007: Search uses Postgres full-text search](0007-search-with-postgres-full-text.md)
- [0008: Browser tests and the quick-start check stay out of pull-request CI for now](0008-browser-tests-out-of-pull-request-ci.md)
- [0009: The agent interface is memolib6's own MCP server, acting as a signed-in user](0009-mcp-server-acts-as-a-user.md)
- [0010: Tools outside the browser share one library of operations; the MCP server is the first, a command-line client the next](0010-one-library-of-operations-several-front-ends.md)
