# AGENTS.md — Next.js 15/16 App Router & RSC

> **Stack:** Next.js App Router, React 19, Server Actions, TypeScript  
> **Pack:** `01-nextjs-app-router` (2027 Multi-Framework AI Coding Rules Pack)

## Scope
Enforces Server Component defaults, explicit cache semantics, validated Server Actions, and zero client-bundle secret leaks.

## Hard Engineering Laws
1. Default every page, layout, and data loader to a React Server Component; add `'use client'` only at leaf interactive components.
2. Treat every Server Action as a public HTTP POST endpoint: authenticate session + validate payload with Zod before touching mutations.
3. Never import server-only modules (`db`, `fs`, secret env vars) into `'use client'` trees; guard server modules with `import 'server-only'`.
4. Next.js 15+ async request APIs: always `await cookies()`, `await headers()`, `await params`, and `await searchParams`.
5. Declare explicit caching intent (`cache: 'no-store'`, `revalidateTag`, or `use cache`) — never rely on implicit fetch caching defaults.
6. Keep route handlers (`route.ts`) stateless, return explicit HTTP status codes, and validate webhook signatures against the raw request body (`await req.text()`).

## Forbidden Anti-Patterns
- **DO NOT:** Passing raw database models or `process.env` objects as props from Server Components to Client Components.
- **DO NOT:** Using `useEffect` to fetch initial page data that belongs in an async Server Component.
- **DO NOT:** Prefixing private keys with `NEXT_PUBLIC_` or calling `redirect()` inside a `try/catch` block without rethrowing `NEXT_REDIRECT`.

## Expected File Boundaries
`app/**/page.tsx (RSC) | app/**/actions.ts (Server Actions) | lib/server/** (server-only) | components/ui/** (leaf client)`

## Required Verification Gates
Run every command below and confirm exit code `0` before reporting completion:

```bash
npx tsc --noEmit
```
```bash
npm run lint
```
```bash
npm run build
```
