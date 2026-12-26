# $0 Marketplace Publishing Guide: Open VSX & VS Code Marketplace

Both **Open VSX Registry** (used by Cursor, Windsurf, VSCodium, Gitpod, and Eclipse Theia) and **Visual Studio Code Marketplace** are `$0` to publish.

## 1. Open VSX Registry (Cursor / Windsurf / VSCodium)

1. Sign in at `https://open-vsx.org` with GitHub (`silentdirectivellc-hub`).
2. Sign the Eclipse Open VSX Publisher Agreement once in your user profile.
3. Generate an Open VSX Personal Access Token and claim namespace `silentdirective`:
   ```bash
   npx ovsx create-namespace silentdirective -p "$OVSX_TOKEN"
   npx ovsx publish data/bm7_devplugins/vscode-hookcheck-1.0.0.vsix -p "$OVSX_TOKEN"
   ```
   Or publish directly from source directory:
   ```bash
   cd tools/bm7_devplugins/vscode-hookcheck
   npx ovsx publish -p "$OVSX_TOKEN"
   ```

## 2. Visual Studio Code Marketplace (Microsoft)

1. Sign in at `https://marketplace.visualstudio.com/manage` with a free Microsoft / Azure DevOps account.
2. Create publisher ID `silentdirective` (`$0`).
3. Create an Azure DevOps PAT with scope **Marketplace -> Manage**.
4. Package & publish:
   ```bash
   cd tools/bm7_devplugins/vscode-hookcheck
   npx @vscode/vsce package
   npx @vscode/vsce publish -p "$VSCE_PAT"
   ```

## Pre-Submission Verification Checklist
- [x] `package.json` passes VS Code schema validation (`engines.vscode`, `publisher`, `icon`, `repository`, `license`)
- [x] `media/icon.png` is 128x128 valid PNG
- [x] `node --check extension.js` and `node --check scanner.js` pass with exit 0
- [x] Zero runtime npm dependencies (`node_modules` not required)
- [x] Pre-built `.vsix` verified via `build_and_test.py --self-test`
