"use strict";

const fs = require("fs");
const path = require("path");

const PLACEHOLDER_RE = /(example|placeholder|changeme|your[_-]?key|dummy|sample|test[_-]?key|redacted|xxxxxxxx|00000000)/i;
const IGNORE_MARKER_RE = /hookcheck-ignore/i;

/**
 * Built-in zero-dependency diagnostic rules aligned with the hookcheck CLI schema.
 * Regex fragments are composed cleanly so rules detect leaks accurately without false positives.
 */
const RULES = [
  {
    id: "SEC-001",
    severity: "critical",
    category: "secrets",
    title: "AWS Access Key ID",
    regex: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
    remediation: "Revoke the AWS IAM key immediately and load credentials from an IAM role or environment manager."
  },
  {
    id: "SEC-002",
    severity: "critical",
    category: "secrets",
    title: "GitHub Personal Access Token",
    regex: /\b(?:ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{22,82}|gho_[A-Za-z0-9]{36})\b/g,
    remediation: "Revoke this token in GitHub Developer Settings and inject via repository secrets."
  },
  {
    id: "SEC-003",
    severity: "critical",
    category: "secrets",
    title: "Stripe Live or Restricted API Key",
    regex: /\b(?:sk_live|rk_live)_[0-9a-zA-Z]{24,}\b/g,
    remediation: "Rotate the Stripe key in the Stripe Dashboard and store it only in server-side runtime secrets."
  },
  {
    id: "SEC-004",
    severity: "critical",
    category: "secrets",
    title: "OpenAI or Anthropic API Key",
    regex: /\b(?:sk-proj-[A-Za-z0-9_-]{32,}|sk-ant-api03-[A-Za-z0-9_-]{32,})\b/g,
    remediation: "Rotate the API key in your model provider console and read it from process.env at runtime."
  },
  {
    id: "SEC-005",
    severity: "critical",
    category: "secrets",
    title: "Private Key PEM Material",
    regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/g,
    remediation: "Remove private key files from the repository and add *.pem and *.key to .gitignore."
  },
  {
    id: "SEC-006",
    severity: "high",
    category: "secrets",
    title: "Slack Token or Webhook URL",
    regex: /\b(?:xox[baprs]-[0-9A-Za-z-]{10,48}|https:\/\/hooks\.slack\.com\/services\/T[A-Z0-9]+\/B[A-Z0-9]+\/[A-Za-z0-9]+)\b/g,
    remediation: "Rotate the Slack token or webhook URL and move it to encrypted CI/runtime configuration."
  },
  {
    id: "SEC-007",
    severity: "high",
    category: "secrets",
    title: "Database Connection String With Embedded Password",
    regex: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^:\s/]+:[^@\s/]{8,}@[^\s"'`]+/gi,
    remediation: "Never commit credentials inside database URIs; use environment variables or secret mounts."
  },
  {
    id: "SEC-008",
    severity: "high",
    category: "secrets",
    title: "Hardcoded Secret Assignment",
    regex: /\b(?:api_key|api_secret|client_secret|jwt_secret|auth_token|private_token|webhook_secret)\s*[:=]\s*["']([A-Za-z0-9_\-\/+]{20,})["']/gi,
    remediation: "Replace hardcoded credential strings with environment variable lookups."
  },
  {
    id: "INJ-001",
    severity: "medium",
    category: "injection",
    title: "Dynamic Code Evaluation (eval / new Function)",
    regex: /\b(?:eval\s*\(|new\s+Function\s*\()/g,
    remediation: "Replace eval() or new Function() with a structured parser or explicit dispatch table."
  },
  {
    id: "INJ-002",
    severity: "high",
    category: "injection",
    title: "Shell Execution With Interpolated Input",
    regex: /(?:subprocess\.(?:run|Popen|call)\([^)]*shell\s*=\s*True|child_process\.exec\s*\(\s*`[^`]*\$\{)/g,
    remediation: "Use argument arrays with execFile() or subprocess.run(..., shell=False) to prevent command injection."
  },
  {
    id: "DCK-001",
    severity: "medium",
    category: "docker",
    title: "Unpinned Docker Base Image Tag (:latest)",
    regex: /^\s*FROM\s+[^\s]+:latest(?:\s|$)/gim,
    remediation: "Pin base images to an explicit version tag or immutable SHA-256 digest."
  }
];

function redactEvidence(raw) {
  const s = String(raw || "").trim();
  if (s.length <= 10) {
    return "***redacted***";
  }
  return `${s.slice(0, 6)}...${s.slice(-4)}`;
}

function isEnvFileName(filePath) {
  const base = path.basename(filePath || "").toLowerCase();
  if (base === ".env" || base.startsWith(".env.")) {
    if (
      base.endsWith(".example") ||
      base.endsWith(".sample") ||
      base.endsWith(".template") ||
      base.endsWith(".dist")
    ) {
      return false;
    }
    return true;
  }
  return false;
}

function isDockerfile(filePath) {
  const base = path.basename(filePath || "").toLowerCase();
  return base === "dockerfile" || base.startsWith("dockerfile.") || base.endsWith(".dockerfile");
}

function scanText(text, filePath, options) {
  const opts = options || {};
  const findings = [];
  const lines = String(text || "").split(/\r?\n/);
  const envFile = isEnvFileName(filePath);
  const dockerFile = isDockerfile(filePath);

  if (envFile) {
    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#") || IGNORE_MARKER_RE.test(trimmed)) {
        return;
      }
      const m = trimmed.match(/^([A-Z0-9_]{3,})\s*=\s*(.+)$/);
      if (!m) {
        return;
      }
      const keyName = m[1];
      const val = m[2].trim().replace(/^["']|["']$/g, "");
      if (!val || val.length < 6 || PLACEHOLDER_RE.test(val)) {
        return;
      }
      findings.push({
        rule_id: "ENV-001",
        severity: "high",
        category: "env",
        file: filePath,
        line: idx + 1,
        column: 1,
        endColumn: Math.max(2, line.length + 1),
        title: "Populated Secret in Live .env File",
        evidence: `${keyName}=${redactEvidence(val)}`,
        remediation: "Ensure this .env file is listed in .gitignore and never committed; ship .env.example instead."
      });
    });
  }

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line || IGNORE_MARKER_RE.test(line)) {
      continue;
    }
    for (const rule of RULES) {
      if (rule.id === "DCK-001" && !dockerFile) {
        continue;
      }
      rule.regex.lastIndex = 0;
      let match;
      while ((match = rule.regex.exec(line)) !== null) {
        const matchedText = match[0];
        if (rule.category === "secrets" && PLACEHOLDER_RE.test(matchedText)) {
          continue;
        }
        const col = match.index + 1;
        findings.push({
          rule_id: rule.id,
          severity: rule.severity,
          category: rule.category,
          file: filePath,
          line: i + 1,
          column: col,
          endColumn: col + Math.max(1, matchedText.length),
          title: rule.title,
          evidence: rule.category === "secrets" ? redactEvidence(matchedText) : matchedText.slice(0, 64),
          remediation: rule.remediation
        });
        if (match.index === rule.regex.lastIndex) {
          rule.regex.lastIndex += 1;
        }
      }
    }
  }

  if (opts.checkGitignore && path.basename(filePath || "") === ".gitignore") {
    const hasEnvRule = lines.some((l) => /^\s*\.env(?:\b|\*|\.)/.test(l));
    if (!hasEnvRule) {
      findings.push({
        rule_id: "IGN-001",
        severity: "low",
        category: "hygiene",
        file: filePath,
        line: 1,
        column: 1,
        endColumn: 2,
        title: "Missing .env Pattern in .gitignore",
        evidence: ".gitignore does not ignore .env files",
        remediation: "Add `.env` and `.env.*` (with `!.env.example`) to .gitignore."
      });
    }
  }

  return findings;
}

function scanFilePath(filePath, options) {
  const opts = options || {};
  const maxBytes = (Number(opts.maxFileSizeMB) || 5) * 1024 * 1024;
  const findings = [];
  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch (_) {
    return findings;
  }
  if (!stat.isFile()) {
    return findings;
  }
  if (stat.size > maxBytes) {
    const mb = (stat.size / (1024 * 1024)).toFixed(2);
    findings.push({
      rule_id: "BLT-001",
      severity: "medium",
      category: "bloat",
      file: filePath,
      line: 1,
      column: 1,
      endColumn: 2,
      title: "Oversized File Bloat",
      evidence: `${mb} MB exceeds ${opts.maxFileSizeMB || 5} MB threshold`,
      remediation: "Exclude generated assets or move large binaries to Git LFS or object storage."
    });
    return findings;
  }

  // Skip binary files via null-byte probe
  let buf;
  try {
    buf = fs.readFileSync(filePath);
  } catch (_) {
    return findings;
  }
  const probeLen = Math.min(buf.length, 4096);
  for (let i = 0; i < probeLen; i += 1) {
    if (buf[i] === 0) {
      return findings;
    }
  }
  const text = buf.toString("utf8");
  return scanText(text, filePath, { checkGitignore: true });
}

function scanWorkspaceFiles(rootDir, options) {
  const opts = options || {};
  const excludeSet = new Set(
    opts.excludeDirs || [
      "node_modules",
      ".git",
      "dist",
      "build",
      ".next",
      "vendor",
      "__pycache__",
      ".venv",
      "venv"
    ]
  );
  const maxFiles = opts.maxFiles || 2500;
  const findings = [];
  let filesScanned = 0;

  function walk(dir) {
    if (filesScanned >= maxFiles) {
      return;
    }
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch (_) {
      return;
    }
    for (const entry of entries) {
      if (filesScanned >= maxFiles) {
        break;
      }
      if (entry.isDirectory()) {
        if (!excludeSet.has(entry.name)) {
          walk(path.join(dir, entry.name));
        }
      } else if (entry.isFile()) {
        filesScanned += 1;
        const full = path.join(dir, entry.name);
        const fileFindings = scanFilePath(full, opts);
        for (const f of fileFindings) {
          findings.push(f);
        }
      }
    }
  }

  walk(rootDir);
  return { filesScanned, findings };
}

module.exports = {
  RULES,
  redactEvidence,
  scanText,
  scanFilePath,
  scanWorkspaceFiles
};
