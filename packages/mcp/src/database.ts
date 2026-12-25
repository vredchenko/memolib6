// The generated database types live with the web app, where `bun run
// db:types` writes them and CI checks them against the migrations. This
// package shares the types only, not the web app's data layer.
export type { Database } from "../../../apps/web/src/api/database.types";
