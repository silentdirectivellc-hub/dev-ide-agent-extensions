# CLAUDE.md — Next.js 15/16 App Router & RSC

**Stack:** Next.js App Router, React 19, Server Actions, TypeScript  
**Purpose:** Enforces Server Component defaults, explicit cache semantics, validated Server Actions, and zero client-bundle secret leaks.

## Working Agreements
- Read existing files and conventions before proposing refactors.
- Make minimal, surgical edits aligned with the file map: `app/**/page.tsx (RSC) | app/**/actions.ts (Server Actions) | lib/server/** (server-only) | components/ui/** (leaf client)`.
- Never echo, commit, or fabricate live credentials or `.env` values.

## Stack Invariants
- Default every page, layout, and data loader to a React Server Component; add `'use client'` only at leaf interactive components.
- Treat every Server Action as a public HTTP POST endpoint: authenticate session + validate payload with Zod before touching mutations.
- Never import server-only modules (`db`, `fs`, secret env vars) into `'use client'` trees; guard server modules with `import 'server-only'`.
- Next.js 15+ async request APIs: always `await cookies()`, `await headers()`, `await params`, and `await searchParams`.
- Declare explicit caching intent (`cache: 'no-store'`, `revalidateTag`, or `use cache`) — never rely on implicit fetch caching defaults.
- Keep route handlers (`route.ts`) stateless, return explicit HTTP status codes, and validate webhook signatures against the raw request body (`await req.text()`).

## Avoid
- Passing raw database models or `process.env` objects as props from Server Components to Client Components.
- Using `useEffect` to fetch initial page data that belongs in an async Server Component.
- Prefixing private keys with `NEXT_PUBLIC_` or calling `redirect()` inside a `try/catch` block without rethrowing `NEXT_REDIRECT`.

## Verification Command
```bash
npx tsc --noEmit && npm run lint && npm run build
```
