"use strict";

let obsidian = null;
try {
  obsidian = require("obsidian");
} catch (_) {
  obsidian = null;
}

const PluginBase = obsidian ? obsidian.Plugin : class {};
const ModalBase = obsidian ? obsidian.Modal : class {};
const SettingTabBase = obsidian ? obsidian.PluginSettingTab : class {};

const DEFAULT_SETTINGS = {
  excludedFolders: ["Templates", ".obsidian", "Archive"],
  requiredFrontmatterKeys: ["tags", "created"],
  reportPath: "Vault Hygiene Report.md",
  orphanMode: "strict",
  checkCrossVaultH1: true
};

function normalizePath(p) {
  return String(p || "").replace(/\\/g, "/").replace(/^\/+/, "");
}

function stripExtension(p) {
  return normalizePath(p).replace(/\.md$/i, "");
}

function baseNameNoExt(p) {
  const norm = normalizePath(p);
  const parts = norm.split("/");
  return stripExtension(parts[parts.length - 1] || "");
}

function isExcludedPath(filePath, excludedFolders) {
  const norm = normalizePath(filePath).toLowerCase();
  for (const folder of excludedFolders || []) {
    const clean = normalizePath(folder).replace(/\/+$/, "").toLowerCase();
    if (!clean) {
      continue;
    }
    if (norm === clean || norm.startsWith(`${clean}/`)) {
      return true;
    }
  }
  return false;
}

/**
 * Parse YAML frontmatter block cleanly without external YAML parsers.
 */
function parseFrontmatter(content) {
  const text = String(content || "");
  const lines = text.split(/\r?\n/);
  if (lines.length < 3 || lines[0].trim() !== "---") {
    return { present: false, keys: {}, aliases: [], bodyStartLine: 1 };
  }

  let endIdx = -1;
  for (let i = 1; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (trimmed === "---" || trimmed === "...") {
      endIdx = i;
      break;
    }
  }
  if (endIdx === -1) {
    return { present: false, keys: {}, aliases: [], bodyStartLine: 1 };
  }

  const keys = {};
  const aliases = [];
  let currentListKey = null;

  for (let i = 1; i < endIdx; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const listItem = line.match(/^\s*-\s+(.+)$/);
    if (listItem && currentListKey) {
      const val = listItem[1].trim().replace(/^["']|["']$/g, "");
      if (Array.isArray(keys[currentListKey])) {
        keys[currentListKey].push(val);
      } else {
        keys[currentListKey] = [val];
      }
      if (currentListKey === "aliases" || currentListKey === "alias") {
        aliases.push(val);
      }
      continue;
    }

    const kv = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (kv) {
      const k = kv[1].toLowerCase();
      const rawVal = kv[2].trim();
      currentListKey = k;
      if (!rawVal) {
        keys[k] = [];
      } else if (rawVal.startsWith("[") && rawVal.endsWith("]")) {
        const inner = rawVal.slice(1, -1).trim();
        const items = inner
          ? inner.split(",").map((s) => s.trim().replace(/^["']|["']$/g, "")).filter(Boolean)
          : [];
        keys[k] = items;
        if (k === "aliases" || k === "alias") {
          for (const item of items) {
            aliases.push(item);
          }
        }
      } else {
        const cleanVal = rawVal.replace(/^["']|["']$/g, "");
        keys[k] = cleanVal;
        if (k === "aliases" || k === "alias") {
          aliases.push(cleanVal);
        }
      }
    }
  }

  return {
    present: true,
    keys,
    aliases,
    bodyStartLine: endIdx + 2
  };
}

/**
 * Extract wikilinks while ignoring fenced code blocks and inline backtick spans.
 */
function extractWikilinks(content) {
  const lines = String(content || "").split(/\r?\n/);
  const links = [];
  let inFence = false;
  let fenceMarker = "";

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const fenceMatch = line.match(/^\s*(```+|~~~+)/);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceMarker = marker;
      } else if (marker === fenceMarker) {
        inFence = false;
        fenceMarker = "";
      }
      continue;
    }
    if (inFence) {
      continue;
    }

    // Strip inline backtick spans before scanning links
    const cleaned = line.replace(/`[^`]*`/g, "");
    const re = /(!?)\[\[([^\[\]]+)\]\]/g;
    let m;
    while ((m = re.exec(cleaned)) !== null) {
      const isEmbed = m[1] === "!";
      const rawInner = m[2].trim();
      if (!rawInner) {
        continue;
      }
      const noAlias = rawInner.split("|")[0].trim();
      const targetPart = noAlias.split("#")[0].trim();
      if (!targetPart) {
        // Same-note heading link like [[#Summary]]
        continue;
      }
      if (/^https?:\/\//i.test(targetPart)) {
        continue;
      }
      links.push({
        target: targetPart,
        raw: rawInner,
        isEmbed,
        line: i + 1
      });
    }
  }

  return links;
}

/**
 * Extract ATX markdown headings outside fenced code blocks and YAML frontmatter.
 */
function extractHeadings(content) {
  const fm = parseFrontmatter(content);
  const lines = String(content || "").split(/\r?\n/);
  const headings = [];
  let inFence = false;
  let fenceMarker = "";

  for (let i = Math.max(0, fm.bodyStartLine - 1); i < lines.length; i += 1) {
    const line = lines[i];
    const fenceMatch = line.match(/^\s*(```+|~~~+)/);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceMarker = marker;
      } else if (marker === fenceMarker) {
        inFence = false;
        fenceMarker = "";
      }
      continue;
    }
    if (inFence) {
      continue;
    }

    const hm = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (hm) {
      const text = hm[2].trim();
      headings.push({
        level: hm[1].length,
        text,
        normalized: text.toLowerCase().replace(/\s+/g, " "),
        line: i + 1
      });
    }
  }
  return headings;
}

/**
 * Pure vault auditor usable both inside Obsidian and standalone in Node tests.
 * notes: Array<{ path: string, content: string }>
 * attachments: optional Array<string> (non-markdown file paths in vault)
 */
function auditVaultData(notes, options) {
  const opts = Object.assign({}, DEFAULT_SETTINGS, options || {});
  const attachments = Array.isArray(opts.attachments) ? opts.attachments : [];
  const excludedFolders = opts.excludedFolders || [];
  const requiredKeys = (opts.requiredFrontmatterKeys || []).map((k) => String(k).trim().toLowerCase()).filter(Boolean);

  const reportPathNorm = normalizePath(opts.reportPath || DEFAULT_SETTINGS.reportPath).toLowerCase();

  // Build resolution lookup tables across ALL files in the vault (even excluded ones can be valid targets)
  const targetToPaths = new Map();
  function registerTarget(key, filePath) {
    const k = String(key || "").trim().toLowerCase();
    if (!k) {
      return;
    }
    if (!targetToPaths.has(k)) {
      targetToPaths.set(k, new Set());
    }
    targetToPaths.get(k).add(filePath);
  }

  const parsedNotes = [];
  for (const n of notes || []) {
    const p = normalizePath(n.path);
    const fm = parseFrontmatter(n.content);
    registerTarget(p, p);
    registerTarget(stripExtension(p), p);
    registerTarget(baseNameNoExt(p), p);
    registerTarget(`${baseNameNoExt(p)}.md`, p);
    for (const alias of fm.aliases) {
      registerTarget(alias, p);
    }
    parsedNotes.push({
      path: p,
      content: String(n.content || ""),
      fm,
      excluded: isExcludedPath(p, excludedFolders) || p.toLowerCase() === reportPathNorm
    });
  }

  for (const att of attachments) {
    const p = normalizePath(att);
    const base = p.split("/").pop() || p;
    registerTarget(p, p);
    registerTarget(base, p);
  }

  const incomingCounts = new Map();
  const outgoingCounts = new Map();
  for (const n of parsedNotes) {
    incomingCounts.set(n.path, 0);
    outgoingCounts.set(n.path, 0);
  }

  const brokenLinks = [];
  const missingFrontmatter = [];
  const duplicateHeadings = [];
  const h1Index = new Map();

  for (const n of parsedNotes) {
    const links = extractWikilinks(n.content);
    for (const link of links) {
      const normTarget = normalizePath(link.target).toLowerCase();
      const normNoExt = stripExtension(normTarget);
      const resolved =
        targetToPaths.get(normTarget) ||
        targetToPaths.get(normNoExt) ||
        targetToPaths.get(baseNameNoExt(normTarget));

      if (resolved && resolved.size > 0) {
        outgoingCounts.set(n.path, (outgoingCounts.get(n.path) || 0) + 1);
        for (const dest of resolved) {
          if (dest !== n.path && incomingCounts.has(dest)) {
            incomingCounts.set(dest, (incomingCounts.get(dest) || 0) + 1);
          }
        }
      } else if (!n.excluded) {
        brokenLinks.push({
          file: n.path,
          line: link.line,
          target: link.target,
          isEmbed: link.isEmbed
        });
      }
    }

    if (n.excluded) {
      continue;
    }

    // Check frontmatter completeness
    if (!n.fm.present) {
      missingFrontmatter.push({
        file: n.path,
        reason: "Missing YAML frontmatter block",
        missingKeys: requiredKeys.slice()
      });
    } else {
      const missingKeys = [];
      for (const reqKey of requiredKeys) {
        const val = n.fm.keys[reqKey];
        const isEmpty =
          val === undefined ||
          val === null ||
          val === "" ||
          (Array.isArray(val) && val.length === 0);
        if (isEmpty) {
          missingKeys.push(reqKey);
        }
      }
      if (missingKeys.length > 0) {
        missingFrontmatter.push({
          file: n.path,
          reason: `Missing required key(s): ${missingKeys.join(", ")}`,
          missingKeys
        });
      }
    }

    // Check duplicate headings inside the note + track H1 across vault
    const headings = extractHeadings(n.content);
    const seenInNote = new Map();
    for (const h of headings) {
      if (seenInNote.has(h.normalized)) {
        duplicateHeadings.push({
          scope: "in-note",
          file: n.path,
          line: h.line,
          firstLine: seenInNote.get(h.normalized),
          heading: h.text
        });
      } else {
        seenInNote.set(h.normalized, h.line);
      }

      if (opts.checkCrossVaultH1 && h.level === 1) {
        if (!h1Index.has(h.normalized)) {
          h1Index.set(h.normalized, []);
        }
        h1Index.get(h.normalized).push({ file: n.path, line: h.line, heading: h.text });
      }
    }
  }

  if (opts.checkCrossVaultH1) {
    for (const entries of h1Index.values()) {
      if (entries.length > 1) {
        const first = entries[0];
        for (let i = 1; i < entries.length; i += 1) {
          duplicateHeadings.push({
            scope: "cross-vault-h1",
            file: entries[i].file,
            line: entries[i].line,
            otherFile: first.file,
            heading: entries[i].heading
          });
        }
      }
    }
  }

  const orphans = [];
  let auditedCount = 0;
  for (const n of parsedNotes) {
    if (n.excluded) {
      continue;
    }
    auditedCount += 1;
    const inc = incomingCounts.get(n.path) || 0;
    const out = outgoingCounts.get(n.path) || 0;
    const isOrphan = opts.orphanMode === "no-incoming" ? inc === 0 : inc === 0 && out === 0;
    if (isOrphan) {
      orphans.push({ file: n.path, incoming: inc, outgoing: out });
    }
  }

  const totalIssues =
    brokenLinks.length + orphans.length + missingFrontmatter.length + duplicateHeadings.length;
  const denom = Math.max(1, auditedCount * 2);
  const penalty = Math.min(
    100,
    Math.round(
      ((brokenLinks.length * 3 +
        orphans.length * 1.5 +
        missingFrontmatter.length * 1 +
        duplicateHeadings.length * 1.5) /
        denom) *
        100
    )
  );
  const healthScore = Math.max(0, 100 - penalty);

  return {
    summary: {
      totalNotes: parsedNotes.length,
      auditedNotes: auditedCount,
      brokenLinks: brokenLinks.length,
      orphans: orphans.length,
      missingFrontmatter: missingFrontmatter.length,
      duplicateHeadings: duplicateHeadings.length,
      totalIssues,
      healthScore
    },
    brokenLinks,
    orphans,
    missingFrontmatter,
    duplicateHeadings
  };
}

function renderMarkdownReport(report) {
  const s = report.summary;
  const lines = [
    "---",
    "tags: [vault-hygiene, audit]",
    `generated: ${new Date().toISOString().slice(0, 10)}`,
    `health_score: ${s.healthScore}`,
    "---",
    "",
    "# Vault Hygiene Audit Report",
    "",
    `- **Health score:** ${s.healthScore}/100`,
    `- **Audited notes:** ${s.auditedNotes} (${s.totalNotes} total)`,
    `- **Broken wikilinks:** ${s.brokenLinks}`,
    `- **Orphaned notes:** ${s.orphans}`,
    `- **Frontmatter gaps:** ${s.missingFrontmatter}`,
    `- **Duplicate headings:** ${s.duplicateHeadings}`,
    ""
  ];

  lines.push("## Broken Wikilinks", "");
  if (report.brokenLinks.length === 0) {
    lines.push("None found.", "");
  } else {
    for (const item of report.brokenLinks) {
      lines.push(`- [[${stripExtension(item.file)}]] (line ${item.line}) -> unresolved \`[[${item.target}]]\``);
    }
    lines.push("");
  }

  lines.push("## Orphaned Notes", "");
  if (report.orphans.length === 0) {
    lines.push("None found.", "");
  } else {
    for (const item of report.orphans) {
      lines.push(`- [[${stripExtension(item.file)}]] (${item.incoming} in, ${item.outgoing} out)`);
    }
    lines.push("");
  }

  lines.push("## Missing or Incomplete YAML Frontmatter", "");
  if (report.missingFrontmatter.length === 0) {
    lines.push("None found.", "");
  } else {
    for (const item of report.missingFrontmatter) {
      lines.push(`- [[${stripExtension(item.file)}]] — ${item.reason}`);
    }
    lines.push("");
  }

  lines.push("## Duplicate Headings", "");
  if (report.duplicateHeadings.length === 0) {
    lines.push("None found.", "");
  } else {
    for (const item of report.duplicateHeadings) {
      if (item.scope === "cross-vault-h1") {
        lines.push(
          `- [[${stripExtension(item.file)}]] (line ${item.line}) shares H1 \`${item.heading}\` with [[${stripExtension(item.otherFile)}]]`
        );
      } else {
        lines.push(
          `- [[${stripExtension(item.file)}]] repeats \`${item.heading}\` on lines ${item.firstLine} and ${item.line}`
        );
      }
    }
    lines.push("");
  }

  return lines.join("\n");
}

class VaultHygieneModal extends ModalBase {
  constructor(app, plugin, report) {
    super(app);
    this.plugin = plugin;
    this.report = report;
    this.activeTab = "brokenLinks";
  }

  onOpen() {
    this.render();
  }

  render() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("vh-modal");

    const s = this.report.summary;
    const header = contentEl.createDiv({ cls: "vh-header" });
    header.createEl("h2", { text: "Vault Hygiene Audit", cls: "vh-title" });
    header.createDiv({ text: `Health ${s.healthScore}/100`, cls: "vh-score" });

    const stats = contentEl.createDiv({ cls: "vh-stats" });
    const cards = [
      ["Broken links", s.brokenLinks],
      ["Orphan notes", s.orphans],
      ["Frontmatter", s.missingFrontmatter],
      ["Dup headings", s.duplicateHeadings]
    ];
    for (const [label, val] of cards) {
      const card = stats.createDiv({ cls: "vh-stat" });
      card.createDiv({ text: label, cls: "vh-stat-label" });
      card.createDiv({ text: String(val), cls: "vh-stat-value" });
    }

    const tabs = contentEl.createDiv({ cls: "vh-tabs" });
    const tabDefs = [
      ["brokenLinks", `Broken links (${s.brokenLinks})`],
      ["orphans", `Orphans (${s.orphans})`],
      ["missingFrontmatter", `Frontmatter (${s.missingFrontmatter})`],
      ["duplicateHeadings", `Duplicates (${s.duplicateHeadings})`]
    ];
    for (const [key, label] of tabDefs) {
      const btn = tabs.createEl("button", {
        text: label,
        cls: this.activeTab === key ? "vh-tab is-active" : "vh-tab"
      });
      btn.addEventListener("click", () => {
        this.activeTab = key;
        this.render();
      });
    }

    const list = contentEl.createDiv({ cls: "vh-list" });
    const items = this.report[this.activeTab] || [];
    if (items.length === 0) {
      list.createDiv({ text: "No issues detected in this category.", cls: "vh-empty" });
    } else {
      for (const item of items.slice(0, 200)) {
        const row = list.createDiv({ cls: "vh-row" });
        const link = row.createEl("a", { text: item.file, cls: "vh-row-link" });
        link.addEventListener("click", (evt) => {
          evt.preventDefault();
          this.app.workspace.openLinkText(item.file, "", false);
          this.close();
        });

        let meta = "";
        if (this.activeTab === "brokenLinks") {
          meta = `L${item.line} -> [[${item.target}]]`;
        } else if (this.activeTab === "orphans") {
          meta = `${item.incoming} in / ${item.outgoing} out`;
        } else if (this.activeTab === "missingFrontmatter") {
          meta = item.reason;
        } else if (this.activeTab === "duplicateHeadings") {
          meta =
            item.scope === "cross-vault-h1"
              ? `H1 "${item.heading}" also in ${item.otherFile}`
              : `L${item.firstLine} & L${item.line}: "${item.heading}"`;
        }
        row.createDiv({ text: meta, cls: "vh-row-meta" });
      }
    }

    const actions = contentEl.createDiv({ cls: "vh-actions" });
    actions.createDiv({
      text: `Audited ${s.auditedNotes} notes locally`,
      cls: "vh-footer-note"
    });
    const exportBtn = actions.createEl("button", {
      text: "Write Markdown Report",
      cls: "mod-cta"
    });
    exportBtn.addEventListener("click", async () => {
      await this.plugin.writeReportNote(this.report);
      this.close();
    });
  }

  onClose() {
    this.contentEl.empty();
  }
}

class VaultHygieneSettingTab extends SettingTabBase {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();
    if (!obsidian) {
      return;
    }
    const { Setting } = obsidian;

    new Setting(containerEl)
      .setName("Excluded folders")
      .setDesc("Comma-separated folder prefixes skipped from orphan and frontmatter checks.")
      .addText((text) =>
        text
          .setValue(this.plugin.settings.excludedFolders.join(", "))
          .onChange(async (value) => {
            this.plugin.settings.excludedFolders = value
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Required frontmatter keys")
      .setDesc("Comma-separated YAML keys required on audited notes.")
      .addText((text) =>
        text
          .setValue(this.plugin.settings.requiredFrontmatterKeys.join(", "))
          .onChange(async (value) => {
            this.plugin.settings.requiredFrontmatterKeys = value
              .split(",")
              .map((s) => s.trim().toLowerCase())
              .filter(Boolean);
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Report note path")
      .setDesc("Vault path written when exporting a Markdown audit report.")
      .addText((text) =>
        text
          .setValue(this.plugin.settings.reportPath)
          .onChange(async (value) => {
            this.plugin.settings.reportPath = value.trim() || DEFAULT_SETTINGS.reportPath;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Check cross-vault duplicate H1 headings")
      .setDesc("Flag notes sharing the exact same top-level H1 heading.")
      .addToggle((toggle) =>
        toggle
          .setValue(Boolean(this.plugin.settings.checkCrossVaultH1))
          .onChange(async (value) => {
            this.plugin.settings.checkCrossVaultH1 = value;
            await this.plugin.saveSettings();
          })
      );
  }
}

class VaultHygienePlugin extends PluginBase {
  async onload() {
    await this.loadSettings();

    this.addRibbonIcon("check-square", "Run Vault Hygiene Audit", async () => {
      await this.runAuditModal();
    });

    this.addCommand({
      id: "run-vault-hygiene-audit",
      name: "Run Vault Hygiene Audit",
      callback: async () => {
        await this.runAuditModal();
      }
    });

    this.addCommand({
      id: "export-vault-hygiene-report",
      name: "Export Vault Hygiene Report Note",
      callback: async () => {
        const report = await this.collectAndAudit();
        await this.writeReportNote(report);
      }
    });

    this.addCommand({
      id: "audit-active-note",
      name: "Audit Active Note",
      callback: async () => {
        const file = this.app.workspace.getActiveFile();
        if (!file) {
          if (obsidian) {
            new obsidian.Notice("Open a Markdown note before running an active note audit.");
          }
          return;
        }
        const report = await this.collectAndAudit();
        const fileBroken = report.brokenLinks.filter((x) => x.file === file.path).length;
        const fileFm = report.missingFrontmatter.filter((x) => x.file === file.path).length;
        const fileDup = report.duplicateHeadings.filter((x) => x.file === file.path).length;
        if (obsidian) {
          new obsidian.Notice(
            `${file.basename}: ${fileBroken} broken link(s), ${fileFm} frontmatter gap(s), ${fileDup} duplicate heading(s).`
          );
        }
      }
    });

    this.addSettingTab(new VaultHygieneSettingTab(this.app, this));
  }

  async loadSettings() {
    const saved = (await this.loadData()) || {};
    this.settings = Object.assign({}, DEFAULT_SETTINGS, saved);
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  async collectAndAudit() {
    const allFiles = this.app.vault.getFiles();
    const mdFiles = this.app.vault.getMarkdownFiles();
    const attachments = allFiles
      .filter((f) => !f.path.toLowerCase().endsWith(".md"))
      .map((f) => f.path);

    const notes = [];
    for (const f of mdFiles) {
      const content = await this.app.vault.cachedRead(f);
      notes.push({ path: f.path, content });
    }

    return auditVaultData(notes, Object.assign({}, this.settings, { attachments }));
  }

  async runAuditModal() {
    const report = await this.collectAndAudit();
    new VaultHygieneModal(this.app, this, report).open();
  }

  async writeReportNote(report) {
    const md = renderMarkdownReport(report);
    const targetPath = normalizePath(this.settings.reportPath || DEFAULT_SETTINGS.reportPath);
    const existing = this.app.vault.getAbstractFileByPath(targetPath);
    if (existing) {
      await this.app.vault.modify(existing, md);
    } else {
      await this.app.vault.create(targetPath, md);
    }
    if (obsidian) {
      new obsidian.Notice(`Wrote Vault Hygiene Report to ${targetPath}`);
    }
    await this.app.workspace.openLinkText(targetPath, "", false);
  }
}

VaultHygienePlugin.DEFAULT_SETTINGS = DEFAULT_SETTINGS;
VaultHygienePlugin.parseFrontmatter = parseFrontmatter;
VaultHygienePlugin.extractWikilinks = extractWikilinks;
VaultHygienePlugin.extractHeadings = extractHeadings;
VaultHygienePlugin.auditVaultData = auditVaultData;
VaultHygienePlugin.renderMarkdownReport = renderMarkdownReport;

module.exports = VaultHygienePlugin;
