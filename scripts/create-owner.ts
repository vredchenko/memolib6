// Creates the owner account. Sign-ups are disabled, so this is the only way
// an account comes into being.
//
//   bun run owner:create <email> <password>
//
// Uses the local stack by default. For another instance, set SUPABASE_URL and
// SUPABASE_SECRET_KEY. The secret key bypasses row-level security: it is read
// here, on the command line, and never goes near the web app.

const [email, password] = process.argv.slice(2);
if (!email || !password) {
  console.error("usage: bun run owner:create <email> <password>");
  process.exit(2);
}

async function localStack(): Promise<{ url: string; key: string }> {
  const proc = Bun.spawn(["bunx", "supabase", "status", "--output-format", "json"], {
    stdin: "ignore",
    stdout: "pipe",
    stderr: "ignore",
  });
  const out = await new Response(proc.stdout).text();
  if ((await proc.exited) !== 0) {
    throw new Error("the local Supabase stack is not running; start it with `bun run db:start`");
  }
  // The JSON object is the last line of the output.
  const status = JSON.parse(out.slice(out.lastIndexOf("\n{") + 1)) as Record<string, string>;
  const url = status.API_URL;
  const key = status.SECRET_KEY;
  if (!url || !key) throw new Error("could not read API_URL and SECRET_KEY from `supabase status`");
  return { url, key };
}

const { url, key } =
  process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY
    ? { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_SECRET_KEY }
    : await localStack();

const res = await fetch(`${url}/auth/v1/admin/users`, {
  method: "POST",
  headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
  body: JSON.stringify({ email, password, email_confirm: true }),
});

if (!res.ok) {
  const body = (await res.json().catch(() => ({}))) as { msg?: string; message?: string };
  console.error(`could not create ${email}: ${body.msg ?? body.message ?? res.statusText}`);
  process.exit(1);
}
console.log(`created ${email} on ${url}`);
