# Dev-IDE & Knowledge Agent Extensions (Open-Core MIT)

Three lightweight, zero-dependency developer and knowledge-worker toolkits built for **VS Code / Cursor / Open VSX**, **Obsidian**, and **AI coding agents** (`.cursorrules`, `AGENTS.md`, `CLAUDE.md`).

Storefront & Pro Packs: **https://bm7-devplugins.pages.dev/**

| Toolkit | Target Platform | Runtime Deps | What It Solves | Edition |
| :--- | :--- | :---: | :--- | :--- |
| **[`vscode-hookcheck`](./vscode-hookcheck/)** | VS Code, Cursor, Windsurf, Open VSX | `0` | Real-time secret, `.env`, binary bloat, shell injection, and Docker `:latest` diagnostics in the Problems panel (auto-delegates to [`hookcheck`](https://github.com/silentdirectivellc-hub/hookcheck-cli) CLI when installed). | MIT (Free) |
| **[`obsidian-vault-hygiene`](./obsidian-vault-hygiene/)** | Obsidian Desktop & Mobile (`isDesktopOnly: false`) | `0` | Audits broken `[[wikilinks]]`, orphaned notes, missing YAML frontmatter keys, and duplicate headings with 1-click Markdown report export. | MIT Core / `$29` Pro Pack |
| **[`ai-coding-rules-starter`](./ai-coding-rules-starter/)** | Cursor, Claude Code, Codex, Antigravity | `0` | Production-tested `.cursorrules`, `AGENTS.md`, and `CLAUDE.md` rule packs with hard invariants, anti-patterns, and verification commands. | 3 Free Stacks / `$39` Full 15-Pack |

---

## 1. Install `vscode-hookcheck` (VS Code / Cursor / Open VSX)

Install directly from the pre-built `.vsix` in [`releases/vscode-hookcheck-1.0.0.vsix`](./releases/vscode-hookcheck-1.0.0.vsix):

```bash
code --install-extension releases/vscode-hookcheck-1.0.0.vsix
# Or for Cursor:
cursor --install-extension releases/vscode-hookcheck-1.0.0.vsix
```

- Press `Ctrl+Alt+H` (`Cmd+Alt+H` on macOS) to scan the active file, or run **Hookcheck: Scan Workspace**.
- Uses built-in `scanner.js` with zero npm packages; automatically upgrades to local `hookcheck` CLI (`38` rules + SARIF 2.1.0) if present on `PATH`.
- Marketplace submission guide: [`vscode-hookcheck/OPEN_VSX_AND_MARKETPLACE_GUIDE.md`](./vscode-hookcheck/OPEN_VSX_AND_MARKETPLACE_GUIDE.md).

---

## 2. Install `obsidian-vault-hygiene` (Obsidian Community Plugin)

1. Extract [`releases/obsidian-vault-hygiene-1.0.0.zip`](./releases/obsidian-vault-hygiene-1.0.0.zip) into `<YourVault>/.obsidian/plugins/vault-hygiene-audit/`.
2. Reload Obsidian and enable **Vault Hygiene Audit** under **Settings -> Community plugins**.
3. Click the check-square ribbon icon or run **Run Vault Hygiene Audit** from the command palette to inspect health score, click straight into broken links/orphans, or export `Vault Hygiene Report.md`.
4. Community directory submission checklist: [`obsidian-vault-hygiene/OBSIDIAN_COMMUNITY_SUBMIT_GUIDE.md`](./obsidian-vault-hygiene/OBSIDIAN_COMMUNITY_SUBMIT_GUIDE.md).

---

## 3. Install 2027 Multi-Framework AI Coding Rules

This repository ships **3 complete MIT starter stacks** (`01-nextjs-app-router`, `02-fastapi-python`, `03-cloudflare-workers`):

```bash
./ai-coding-rules-starter/install.sh 01-nextjs-app-router /path/to/your-project
```

See [`ai-coding-rules-starter/CATALOG.md`](./ai-coding-rules-starter/CATALOG.md) for all **15 production stacks** included in the full `$39` 2027 Pack (Stripe/MoR billing, Postgres/SQLite WAL, Tailwind v4 zero-slop, Strict TypeScript + Zod, Playwright E2E, Go 1.23+, Rust Axum/CLI, Docker/CI, React Native Expo, Supabase RLS, Python Agent Pipelines, VS Code & Obsidian Plugins).

---

## Security & Privacy

- 100% local execution, zero telemetry, zero external network calls (see [`PRIVACY.md`](./PRIVACY.md)).
- Zero unsafe `innerHTML` sinks in Obsidian UI; safe `execFile` argument arrays in VS Code extension.

## Pro Packs & Licensing

Core extensions and 3 starter rule stacks are **MIT Licensed**. Full commercial bundles (Polar / Creem Merchant-of-Record receipts, 14-day refund):

- **Obsidian Vault Hygiene Pro Pack (`$29` one-time):** Batch YAML backfill scripts, Q1 vault reset kit, PARA/Zettelkasten schemas, Dataview dashboards.
- **2027 AI Coding Rules 15-Pack (`$39` one-time):** All 15 stacks x 3 formats (`45` rule files) + `install.sh` + lifetime 2027 updates.
- **Complete Bundle (`$59` one-time):** Both Pro packs + Hookcheck Pro team rulesets.

Details & downloads: **https://bm7-devplugins.pages.dev/**
