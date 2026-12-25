# Changelog

All notable changes to memolib6. One version for the whole project
([SemVer](https://semver.org/spec/v2.0.0.html)); the format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Each release's
section becomes its GitHub release notes, so write for someone reading the
release page.

Add entries under **Unreleased** as changes land, in the pull request that
makes them; a release moves them under its version. How:
[docs/releasing.md](docs/releasing.md).

## [Unreleased]

### Added

- The web app: nested folders of Markdown memos, tags, pinning and starring, file attachments with thumbnails and previews, a Trash, three themes, and sign-in with an account per person, each with a private library.
- The backend, all of it in Supabase: the schema as migrations, row-level security on every table, database functions for operations that touch several rows, and private file storage with no long-lived links.
- Full-text search over memo titles and bodies, with the match highlighted in the note list.
- A UI component library (`packages/ui`) with a published Storybook and accessibility checks in every theme.
- A quick-start compose stack that brings up Supabase and the app on your own machine.
- An MCP server (`packages/mcp`) that lets an AI agent read a library: search, read a memo, list a folder, list tags and the memos under a tag. It signs in as one account, so it sees only that account's library. It builds as an npm package and as a container image; neither is published yet.
- One version for the whole project, a `bun run version` command to check and change it, and a release workflow that publishes a GitHub release from a `vX.Y.Z` tag.

[Unreleased]: https://github.com/vredchenko/memolib6/commits/main
