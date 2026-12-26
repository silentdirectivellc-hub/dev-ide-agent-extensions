# CLAUDE.md — Cloudflare Workers, Pages & D1/R2/KV

**Stack:** Cloudflare Workers, Wrangler v4, D1, KV, R2, Web Crypto API  
**Purpose:** Respects V8 isolate memory/CPU ceilings, Web Standards APIs, prepared D1 statements, and strict Pages `_headers` security.

## Working Agreements
- Read existing files and conventions before proposing refactors.
- Make minimal, surgical edits aligned with the file map: `src/index.ts | wrangler.toml | migrations/*.sql | public/_headers`.
- Never echo, commit, or fabricate live credentials or `.env` values.

## Stack Invariants
- Use Web Standard APIs (`fetch`, `Request`, `Response`, `crypto.subtle`, `ReadableStream`) rather than Node polyfills unless `nodejs_compat` is explicitly required.
- Never persist request-scoped state in module-level globals across invocations — V8 isolates are reused across unrelated requests.
- Bind every D1 SQL query with `.prepare(...).bind(...)`; batch multi-statement writes with `env.DB.batch([...])` for atomic execution.
- Treat Cloudflare KV as eventually consistent (up to 60s propagation); use D1 or Durable Objects for counters, locks, rate limits, and billing state.
- Use `ctx.waitUntil(...)` for non-blocking telemetry or webhook fan-out so responses return without stalling on background work.
- Ship static Cloudflare Pages bundles with explicit `_headers` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`) and never echo `CLOUDFLARE_API_TOKEN` in deploy logs.

## Avoid
- Buffering large R2 objects completely in memory (`await obj.arrayBuffer()`) instead of streaming `obj.body` directly into `new Response()`.
- String-interpolating user input into D1 SQL statements.
- Using `setTimeout` polling loops inside a Worker fetch handler.

## Verification Command
```bash
npx tsc --noEmit && npx wrangler deploy --dry-run && npx vitest run
```
