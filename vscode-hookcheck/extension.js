"use strict";

const path = require("path");
const { execFile } = require("child_process");
const vscode = require("vscode");
const scanner = require("./scanner");

let diagnosticCollection;
let statusBarItem;
let lastScanMeta = { mode: "idle", files: 0, findings: 0, engine: "builtin-js" };

function getConfig() {
  const cfg = vscode.workspace.getConfiguration("hookcheck");
  return {
    enable: cfg.get("enable", true),
    scanOnSave: cfg.get("scanOnSave", true),
    preferCli: cfg.get("preferCli", true),
    cliPath: cfg.get("cliPath", "hookcheck"),
    maxFileSizeMB: cfg.get("maxFileSizeMB", 5),
    excludeDirs: cfg.get("excludeDirs", [
      "node_modules",
      ".git",
      "dist",
      "build",
      ".next",
      "vendor",
      "__pycache__",
      ".venv",
      "venv"
    ])
  };
}

function toVsCodeSeverity(sev) {
  const s = String(sev || "").toLowerCase();
  if (s === "critical" || s === "high") {
    return vscode.DiagnosticSeverity.Error;
  }
  if (s === "medium") {
    return vscode.DiagnosticSeverity.Warning;
  }
  return vscode.DiagnosticSeverity.Information;
}

function findingToDiagnostic(f) {
  const lineIdx = Math.max(0, (Number(f.line) || 1) - 1);
  const startCol = Math.max(0, (Number(f.column) || 1) - 1);
  const endCol = Math.max(startCol + 1, (Number(f.endColumn) || startCol + 12) - 1);
  const range = new vscode.Range(lineIdx, startCol, lineIdx, endCol);
  const evidencePart = f.evidence ? ` (${f.evidence})` : "";
  const remediationPart = f.remediation ? ` — ${f.remediation}` : "";
  const msg = `${f.title}${evidencePart}${remediationPart}`;
  const diag = new vscode.Diagnostic(range, msg, toVsCodeSeverity(f.severity));
  diag.source = "hookcheck";
  diag.code = f.rule_id || "HOOKCHECK";
  return diag;
}

function runCliScan(targetPath, cliPath, maxFileSizeMB) {
  return new Promise((resolve) => {
    const args = [
      "scan",
      targetPath,
      "--format",
      "json",
      "--max-file-mb",
      String(maxFileSizeMB || 5)
    ];
    execFile(cliPath, args, { timeout: 12000, maxBuffer: 4 * 1024 * 1024 }, (err, stdout) => {
      if (err && err.code === "ENOENT") {
        resolve({ available: false, findings: [], filesScanned: 0 });
        return;
      }
      if (!stdout || !stdout.trim()) {
        resolve({ available: false, findings: [], filesScanned: 0 });
        return;
      }
      try {
        const payload = JSON.parse(stdout);
        const findings = Array.isArray(payload.findings) ? payload.findings : [];
        const filesScanned = (payload.stats && payload.stats.files_scanned) || 1;
        resolve({ available: true, findings, filesScanned });
      } catch (_) {
        resolve({ available: false, findings: [], filesScanned: 0 });
      }
    });
  });
}

function updateStatusBar() {
  if (!statusBarItem) {
    return;
  }
  let total = 0;
  diagnosticCollection.forEach((_uri, diags) => {
    total += diags.length;
  });
  lastScanMeta.findings = total;
  if (total === 0) {
    statusBarItem.text = "$(shield) Hookcheck: Clean";
    statusBarItem.tooltip = `Engine: ${lastScanMeta.engine} | Files: ${lastScanMeta.files} | 0 findings`;
  } else {
    statusBarItem.text = `$(warning) Hookcheck: ${total}`;
    statusBarItem.tooltip = `Engine: ${lastScanMeta.engine} | ${total} diagnostic(s). Click for summary.`;
  }
}

async function scanDocument(document) {
  const cfg = getConfig();
  if (!cfg.enable || !document || document.uri.scheme !== "file") {
    return;
  }
  const filePath = document.uri.fsPath;
  let findings = [];
  let engine = "builtin-js";

  if (cfg.preferCli) {
    const cliRes = await runCliScan(filePath, cfg.cliPath, cfg.maxFileSizeMB);
    if (cliRes.available) {
      engine = "hookcheck-cli";
      findings = cliRes.findings;
    } else {
      findings = scanner.scanText(document.getText(), filePath, { checkGitignore: true });
    }
  } else {
    findings = scanner.scanText(document.getText(), filePath, { checkGitignore: true });
  }

  const diags = findings.map(findingToDiagnostic);
  diagnosticCollection.set(document.uri, diags);
  lastScanMeta = { mode: "file", files: 1, findings: diags.length, engine };
  updateStatusBar();
}

async function scanWorkspace() {
  const cfg = getConfig();
  if (!cfg.enable) {
    vscode.window.showInformationMessage("Hookcheck diagnostics are disabled in settings.");
    return;
  }
  const folders = vscode.workspace.workspaceFolders;
  if (!folders || folders.length === 0) {
    vscode.window.showInformationMessage("Open a workspace folder before running Hookcheck workspace scan.");
    return;
  }

  diagnosticCollection.clear();
  let totalFiles = 0;
  let engine = "builtin-js";
  const byFile = new Map();

  for (const folder of folders) {
    const rootPath = folder.uri.fsPath;
    let findings = [];
    if (cfg.preferCli) {
      const cliRes = await runCliScan(rootPath, cfg.cliPath, cfg.maxFileSizeMB);
      if (cliRes.available) {
        engine = "hookcheck-cli";
        totalFiles += cliRes.filesScanned;
        findings = cliRes.findings.map((f) => ({
          ...f,
          file: path.isAbsolute(f.file) ? f.file : path.join(rootPath, f.file)
        }));
      } else {
        const res = scanner.scanWorkspaceFiles(rootPath, cfg);
        totalFiles += res.filesScanned;
        findings = res.findings;
      }
    } else {
      const res = scanner.scanWorkspaceFiles(rootPath, cfg);
      totalFiles += res.filesScanned;
      findings = res.findings;
    }

    for (const f of findings) {
      const fp = f.file || rootPath;
      if (!byFile.has(fp)) {
        byFile.set(fp, []);
      }
      byFile.get(fp).push(findingToDiagnostic(f));
    }
  }

  for (const [fp, diags] of byFile.entries()) {
    diagnosticCollection.set(vscode.Uri.file(fp), diags);
  }

  lastScanMeta = { mode: "workspace", files: totalFiles, findings: 0, engine };
  updateStatusBar();
  vscode.window.showInformationMessage(
    `Hookcheck (${engine}): scanned ${totalFiles} file(s), found ${lastScanMeta.findings} issue(s).`
  );
}

function activate(context) {
  diagnosticCollection = vscode.languages.createDiagnosticCollection("hookcheck");
  statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  statusBarItem.command = "hookcheck.showSummary";
  statusBarItem.text = "$(shield) Hookcheck: Clean";
  statusBarItem.show();

  context.subscriptions.push(
    diagnosticCollection,
    statusBarItem,
    vscode.commands.registerCommand("hookcheck.scanActiveFile", async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) {
        vscode.window.showInformationMessage("No active text editor to scan.");
        return;
      }
      await scanDocument(editor.document);
    }),
    vscode.commands.registerCommand("hookcheck.scanWorkspace", scanWorkspace),
    vscode.commands.registerCommand("hookcheck.clearDiagnostics", () => {
      diagnosticCollection.clear();
      updateStatusBar();
    }),
    vscode.commands.registerCommand("hookcheck.showSummary", () => {
      vscode.commands.executeCommand("workbench.actions.view.problems");
      vscode.window.showInformationMessage(
        `Hookcheck (${lastScanMeta.engine}) — ${lastScanMeta.findings} active issue(s) across ${lastScanMeta.files} scanned file(s).`
      );
    }),
    vscode.workspace.onDidSaveTextDocument((doc) => {
      if (getConfig().scanOnSave) {
        scanDocument(doc);
      }
    }),
    vscode.workspace.onDidOpenTextDocument((doc) => {
      if (getConfig().enable) {
        scanDocument(doc);
      }
    })
  );

  if (vscode.window.activeTextEditor) {
    scanDocument(vscode.window.activeTextEditor.document);
  }
}

function deactivate() {
  if (diagnosticCollection) {
    diagnosticCollection.dispose();
  }
}

module.exports = {
  activate,
  deactivate
};
