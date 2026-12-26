# Hookcheck for VS Code & Cursor

Real-time secret, `.env` leak, binary bloat, shell injection, and Docker `:latest` diagnostics directly inside the VS Code, Cursor, Windsurf, and VSCodium **Problems** panel.

- **Zero runtime npm dependencies:** Runs out of the box with a built-in pure JavaScript scanner (`scanner.js`).
- **Optional CLI upgrade:** Automatically delegates to [`hookcheck`](https://github.com/silentdirectivellc-hub/hookcheck-cli) (`38` DevSecOps rules + SARIF 2.1.0) when installed on `PATH`, falling back silently to the built-in engine otherwise.
- **Redacted diagnostics:** Matched credentials are truncated (`sk_liv...7n6m`) before appearing in Problems or notifications.
- **100% local:** Zero telemetry, zero network calls, zero file uploads.

## Commands & Keybindings

| Command | Shortcut | Action |
| :--- | :--- | :--- |
| `Hookcheck: Scan Active File` | `Ctrl+Alt+H` / `Cmd+Alt+H` | Scan the currently focused editor file |
| `Hookcheck: Scan Workspace` | Command Palette | Scan all text files + binary bloat sizes across workspace folders |
| `Hookcheck: Show Scan Summary` | Status Bar Click | Focus Problems panel and report active engine + finding count |
| `Hookcheck: Clear Diagnostics` | Command Palette | Clear all Hookcheck diagnostics |

## Built-In Rules (`scanner.js`)

- `SEC-001`..`SEC-008`: AWS keys, GitHub PATs, Stripe live/restricted keys, OpenAI/Anthropic keys, PEM private keys, Slack tokens/webhooks, DB credentials in URIs, hardcoded secret assignments.
- `ENV-001`: Populated secrets in live `.env` files (skips `.env.example` / `.env.sample`).
- `BLT-001`: Oversized files exceeding `hookcheck.maxFileSizeMB` (default `5 MB`).
- `INJ-001` / `INJ-002`: `eval()`, `new Function()`, interpolated `child_process.exec()`, `subprocess.*(..., shell=True)`.
- `DCK-001`: Unpinned `FROM ...:latest` Docker base images.
- `IGN-001`: Missing `.env` rule inside `.gitignore`.

Add `// hookcheck-ignore` or `# hookcheck-ignore` on any line to suppress intentional test fixtures.

## Install Locally (`.vsix`)

```bash
code --install-extension vscode-hookcheck-1.0.0.vsix
# Or in Cursor:
cursor --install-extension vscode-hookcheck-1.0.0.vsix
```

Homepage & Pro Packs: **https://bm7-devplugins.pages.dev/**
