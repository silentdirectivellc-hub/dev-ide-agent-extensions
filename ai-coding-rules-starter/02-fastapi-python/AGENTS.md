# AGENTS.md — FastAPI & Pydantic v2 Async Backend

> **Stack:** Python 3.12+, FastAPI, Pydantic v2, httpx, SQLAlchemy 2.0  
> **Pack:** `02-fastapi-python` (2027 Multi-Framework AI Coding Rules Pack)

## Scope
Eliminates event-loop blocking, enforces strict Pydantic v2 boundary schemas, explicit dependency lifecycles, and typed errors.

## Hard Engineering Laws
1. Never perform blocking I/O (`requests`, sync `psycopg2`, `time.sleep`) inside `async def` endpoints; use `httpx.AsyncClient` or declare a plain `def` route so Starlette uses the threadpool.
2. Separate API DTOs (Pydantic v2 `BaseModel` with `model_config = ConfigDict(extra='forbid')`) from ORM database models.
3. Manage shared pools (`AsyncEngine`, `httpx.AsyncClient`, Redis) exclusively inside FastAPI's `@asynccontextmanager` `lifespan` handler — zero global lazy clients.
4. Inject auth, DB sessions, and rate limiters via `Annotated[..., Depends(...)]` so unit tests override dependencies cleanly without monkeypatching.
5. Return RFC 7807 / structured error JSON with stable machine-readable `error_code` fields and never leak stack traces in 5xx responses.
6. Use `pydantic-settings` for startup config validation so missing env vars fail fast on boot rather than at request time.

## Forbidden Anti-Patterns
- **DO NOT:** Using mutable default arguments (`items: list[str] = []`) or Pydantic v1 `.dict()` / `@validator` decorators.
- **DO NOT:** Returning raw SQLAlchemy ORM instances directly from endpoints (triggers lazy-load DetachedInstanceError).
- **DO NOT:** Catching bare `Exception` and returning HTTP 200 with `{'ok': false}`.

## Expected File Boundaries
`app/main.py (lifespan) | app/routers/** | app/schemas/** (Pydantic v2) | app/services/** | tests/**`

## Required Verification Gates
Run every command below and confirm exit code `0` before reporting completion:

```bash
ruff check .
```
```bash
mypy app/
```
```bash
pytest -q
```
