# AGENTS.md — Cloudflare Workers, Pages & D1/R2/KV

> **Stack:** Cloudflare Workers, Wrangler v4, D1, KV, R2, Web Crypto API  
> **Pack:** `03-cloudflare-workers` (2027 Multi-Framework AI Coding Rules Pack)

## Scope
Respects V8 isolate memory/CPU ceilings, Web Standards APIs, prepared D1 statements, and strict Pages `_headers` security.

## Hard Engineering Laws
1. Use Web Standard APIs (`fetch`, `Request`, `Response`, `crypto.subtle`, `ReadableStream`) rather than Node polyfills unless `nodejs_compat` is explicitly required.
2. Never persist request-scoped state in module-level globals across invocations — V8 isolates are reused across unrelated requests.
3. Bind every D1 SQL query with `.prepare(...).bind(...)`; batch multi-statement writes with `env.DB.batch([...])` for atomic execution.
4. Treat Cloudflare KV as eventually consistent (up to 60s propagation); use D1 or Durable Objects for counters, locks, rate limits, and billing state.
5. Use `ctx.waitUntil(...)` for non-blocking telemetry or webhook fan-out so responses return without stalling on background work.
6. Ship static Cloudflare Pages bundles with explicit `_headers` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`) and never echo `CLOUDFLARE_API_TOKEN` in deploy logs.

## Forbidden Anti-Patterns
- **DO NOT:** Buffering large R2 objects completely in memory (`await obj.arrayBuffer()`) instead of streaming `obj.body` directly into `new Response()`.
- **DO NOT:** String-interpolating user input into D1 SQL statements.
- **DO NOT:** Using `setTimeout` polling loops inside a Worker fetch handler.

## Expected File Boundaries
`src/index.ts | wrangler.toml | migrations/*.sql | public/_headers`

## Required Verification Gates
Run every command below and confirm exit code `0` before reporting completion:

```bash
npx tsc --noEmit
```
```bash
npx wrangler deploy --dry-run
```
```bash
npx vitest run
```
