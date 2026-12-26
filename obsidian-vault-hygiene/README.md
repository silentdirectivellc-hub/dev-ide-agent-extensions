# Vault Hygiene Audit for Obsidian

Audit broken `[[wikilinks]]`, orphaned notes, missing YAML frontmatter keys, and duplicate headings across any Obsidian vault in seconds — 100% locally on Desktop and Mobile.

## What It Audits

1. **Broken wikilinks & embeds:** Scans `[[Note]]`, `[[Note|Alias]]`, `[[Note#Heading]]`, and `![[Embed]]` while skipping fenced code blocks and inline code, resolving vault paths, basenames, attachments, and YAML `aliases`.
2. **Orphaned notes:** Finds notes with zero incoming and outgoing links while skipping configurable folders (`Templates`, `.obsidian`, `Archive`).
3. **YAML frontmatter gaps:** Detects notes missing a `---` frontmatter block or missing required properties (default `tags`, `created`).
4. **Duplicate headings:** Flags repeated headings within a note (which break `#Heading` anchors) and optional cross-vault duplicate H1 titles.

## Manual Local Install

1. Download `obsidian-vault-hygiene-1.0.0.zip` (or copy `main.js`, `manifest.json`, and `styles.css`).
2. Place those three files in `<YourVault>/.obsidian/plugins/vault-hygiene-audit/`.
3. Reload Obsidian and enable **Vault Hygiene Audit** under **Settings -> Community plugins**.

## Pro Vault Automation Pack ($29 One-Time)

Need batch YAML frontmatter backfill scripts, Q1 vault reset templates, PARA/Zettelkasten schema packs, and Dataview audit dashboards? See **https://bm7-devplugins.pages.dev/**.
