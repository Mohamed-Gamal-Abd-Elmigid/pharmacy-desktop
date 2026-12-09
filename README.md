# صيدلية برو / Pharmacy Pro

Offline-first Windows pharmacy desktop app (Arabic RTL) for a **single pharmacy**.

**Stack:** Electron · React · TypeScript · SQLite (`better-sqlite3`)

## Features

- POS / sales / returns / hold invoices
- Products, barcodes, batches, expiry & reorder alerts
- Purchasing, suppliers, shortage notebook, reorder suggestions
- Customers, credit/debts, simple loyalty points
- Expenses & simple P&L summary
- User roles (admin / pharmacist / cashier) & cashier shifts
- Reports: sales, profit, stock, expiry
- Local backup/restore + optional **AES-256 encrypted** backup to a Google Drive sync folder
- No mandatory subscription lock — works fully offline

## Demo logins

| User | PIN | Role |
|------|-----|------|
| `admin` | `1234` | مدير |
| `pharma` | `1111` | صيدلي |
| `cashier` | `2222` | كاشير |

Sample Arabic products, batches, suppliers, and customers are seeded on first run.

---

## Development

### Requirements

- **Node.js 20 LTS** (required). Do **not** use Node 26 — `better-sqlite3` native builds often fail there. Use `nvm use 20` / `fnm use 20` or download from https://nodejs.org (20.x LTS).
- Supported range: `>=20 <23` (see `package.json` `engines`)
- npm 10+
- Build tools for native modules (`better-sqlite3`) — on Windows: Visual Studio Build Tools; on macOS: Xcode CLT; on Linux: `build-essential` + Python

### Install & run

```bash
# ensure Node 20 LTS (not 26)
node -v   # should print v20.x

npm install
npm run dev
```

`electron` is listed under `devDependencies`. `postinstall` downloads the Electron binary (`node_modules/electron/install.js`) then rebuilds native modules for Electron.

#### If you see `Error: Electron uninstall`

The Electron package is present but its binary failed to download (slow network / China / mirror). Fix:

```bash
# optional: use a mirror before install (example: npmmirror)
export ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"
# or: export ELECTRON_MIRROR="https://cdn.npmmirror.com/binaries/electron/"

npm run electron:install
# same as: node node_modules/electron/install.js

npm run dev
```

Then retry `npm install` if needed so `postinstall` completes cleanly.

### Typecheck

```bash
npm run typecheck
```

### Build renderer + main (no installer)

```bash
npm run build
```

---

## Windows package (.exe / .zip)

```bash
npm install
npm run dist
```

Outputs under `release/`:

| Artifact | Notes |
|----------|--------|
| `PharmacyPro-Setup-<version>.exe` | NSIS installer (best built on **Windows**; on Linux needs full wine32) |
| `PharmacyPro-Setup-<version>.zip` | Portable unpacked app (works from Linux CI without wine32) |
| `win-unpacked/` | Unpacked `صيدلية برو.exe` tree |

Directory-only package:

```bash
npm run dist:dir
```

> `postinstall` runs `electron-builder install-app-deps` so `better-sqlite3` matches the Electron ABI.

---

## Backup / Google Drive

1. **Local:** Settings → Backup → choose USB/external folder → «نسخ احتياطي الآن». Restore from `.db`.
2. **Optional Drive:** Install [Google Drive for Desktop](https://www.google.com/drive/download/), pick the synced folder, set an encryption password, save `.phb` (AES-256-GCM). Restore with the same password. No cloud API key required — file sync handles upload.

Database path (runtime): Electron `userData/data/pharmacy.db`.

---

## Project layout

```
src/main/          Electron main + SQLite services + IPC
src/preload/       contextBridge API (`window.pharmacy`)
src/renderer/      React Arabic RTL UI
```

## License

MIT
