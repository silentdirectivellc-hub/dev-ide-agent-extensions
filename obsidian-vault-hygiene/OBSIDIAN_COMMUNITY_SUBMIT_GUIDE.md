# $0 Submission Guide: Obsidian Community Plugins

Submitting to the official Obsidian Community Plugins directory (`obsidianmd/obsidian-releases`) costs `$0`.

## Release Requirements
1. Publish a GitHub Release tagged `1.0.0` (exact match to `manifest.json` `"version"`, without a `v` prefix for Obsidian releases) containing these three exact release assets:
   - `main.js`
   - `manifest.json`
   - `styles.css`
2. Ensure `versions.json` at repo root maps `"1.0.0": "1.4.0"`.
3. Fork `https://github.com/obsidianmd/obsidian-releases` and append to `community-plugins.json`:
   ```json
   {
     "id": "vault-hygiene-audit",
     "name": "Vault Hygiene Audit",
     "author": "Silent Directive LLC",
     "description": "Audit broken wikilinks, orphaned notes, missing YAML frontmatter, and duplicate headings across your vault locally.",
     "repo": "silentdirectivellc-hub/obsidian-vault-hygiene"
   }
   ```
4. Open a PR on `obsidianmd/obsidian-releases` using the plugin review checklist.

## Compliance Verification
- [x] `isDesktopOnly: false` (zero Node `fs`/`path` calls; pure Obsidian Vault API)
- [x] Zero `innerHTML` / `outerHTML` usage (uses Obsidian `createEl` / `createDiv`)
- [x] Zero network requests or telemetry
- [x] `styles.css` scoped under `.vh-*` using Obsidian theme CSS variables
