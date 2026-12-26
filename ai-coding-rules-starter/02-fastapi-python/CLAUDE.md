# CLAUDE.md — FastAPI & Pydantic v2 Async Backend

**Stack:** Python 3.12+, FastAPI, Pydantic v2, httpx, SQLAlchemy 2.0  
**Purpose:** Eliminates event-loop blocking, enforces strict Pydantic v2 boundary schemas, explicit dependency lifecycles, and typed errors.

## Working Agreements
- Read existing files and conventions before proposing refactors.
- Make minimal, surgical edits aligned with the file map: `app/main.py (lifespan) | app/routers/** | app/schemas/** (Pydantic v2) | app/services/** | tests/**`.
- Never echo, commit, or fabricate live credentials or `.env` values.

## Stack Invariants
- Never perform blocking I/O (`requests`, sync `psycopg2`, `time.sleep`) inside `async def` endpoints; use `httpx.AsyncClient` or declare a plain `def` route so Starlette uses the threadpool.
- Separate API DTOs (Pydantic v2 `BaseModel` with `model_config = ConfigDict(extra='forbid')`) from ORM database models.
- Manage shared pools (`AsyncEngine`, `httpx.AsyncClient`, Redis) exclusively inside FastAPI's `@asynccontextmanager` `lifespan` handler — zero global lazy clients.
- Inject auth, DB sessions, and rate limiters via `Annotated[..., Depends(...)]` so unit tests override dependencies cleanly without monkeypatching.
- Return RFC 7807 / structured error JSON with stable machine-readable `error_code` fields and never leak stack traces in 5xx responses.
- Use `pydantic-settings` for startup config validation so missing env vars fail fast on boot rather than at request time.

## Avoid
- Using mutable default arguments (`items: list[str] = []`) or Pydantic v1 `.dict()` / `@validator` decorators.
- Returning raw SQLAlchemy ORM instances directly from endpoints (triggers lazy-load DetachedInstanceError).
- Catching bare `Exception` and returning HTTP 200 with `{'ok': false}`.

## Verification Command
```bash
ruff check . && mypy app/ && pytest -q
```
