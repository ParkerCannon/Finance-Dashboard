# Finance ThinkDash

A local-only personal finance dashboard built with React, TypeScript, Vite, and a small Node.js update server.

Finance ThinkDash does **not** connect to banks or financial services. Income, expenses, categories, and emergency fund settings are stored only in your browser's `localStorage`.

## Features

- Dashboard with income, expenses, cash flow, and emergency fund progress
- User-defined expense categories with unlimited add/edit/delete/reorder control
- Manual expense entry with customizable frequency and essential/discretionary handling
- Emergency fund planning using both:
  - Essential monthly expenses × target months
  - Annual income × selected percentage range
- Calculators:
  - Mortgage with amortization schedule
  - Loans with amortization schedule
  - Compound interest with growth chart
  - Hourly rate to annual income with optional tax estimate and income-page integration
- JSON backup export/import
- Settings button to update the local app from the GitHub repository
- Local privacy check that blocks accidental finance backup files from being committed

## Requirements

Finance ThinkDash runs on macOS, Linux, and Windows.

- Node.js `^20.19.0` or `>=22.12.0` (LTS recommended)
- npm
- Git
- GitHub CLI (`gh`) for first-time authentication

## Setup

```sh
npm install
```

Authenticate GitHub once if you have not already:

```sh
gh auth login
```

## Quick start

The launcher builds the app if needed, starts the localhost server, and opens your browser.

Windows: double-click `start.bat`, or run:

```bat
start.bat
```

macOS and Linux:

```sh
chmod +x start.sh
./start.sh
```

On any platform:

```sh
npm run launch
```

To force a fresh build, add `--rebuild`:

```sh
npm run launch -- --rebuild
```

To start without opening a browser, add `--no-browser`:

```sh
npm run launch -- --no-browser
```

The app runs at `http://127.0.0.1:4173`. Keep the terminal open while using it and press `Ctrl+C` to stop. Opening `index.html` directly will not work; the app needs the localhost server.

## Development

Start Vite and the localhost update server together:

```sh
npm run dev
```

With defaults, open:

```txt
http://127.0.0.1:5173
```

The update API runs separately on `127.0.0.1:4173` and is proxied through Vite during development.

## Configurable ports

All ports resolve from environment variables. Values must be integers from `1` to `65535`.

| Variable | Purpose | Default |
| --- | --- | --- |
| `VITE_PORT` | Vite development server | `5173` |
| `API_PORT` | Local update API | `4173` |
| `PORT` | Fallback for `API_PORT` | `4173` |
| `PREVIEW_PORT` | `npm run preview` server | `4173` |
| `HOST` | Bind address for Vite and the API | `127.0.0.1` |

Vite dev and the update API cannot use the same port; `npm run dev` fails fast if they collide.

macOS and Linux:

```sh
VITE_PORT=5174 API_PORT=4174 PREVIEW_PORT=4175 HOST=127.0.0.1 npm run dev
```

Windows PowerShell:

```powershell
$env:VITE_PORT = 5174
$env:API_PORT = 4174
$env:PREVIEW_PORT = 4175
$env:HOST = '127.0.0.1'
npm run dev
```

Open the Vite URL printed in the terminal. For a production-mode local run:

## Production build and local run

```sh
npm run build
npm start
```

With defaults, open:

```txt
http://127.0.0.1:4173
```

## Checks

Run all repository checks:

```sh
npm run check:all
```

Individual checks:

```sh
npm run check:privacy
npm run lint
npm run test
npm run build
```

## Updating from GitHub

In the app, go to **Settings → Update from GitHub**.

The button calls a localhost-only endpoint that runs:

```sh
git pull --ff-only origin main
npm install --no-audit --no-fund
npm run build
```

The update server locates npm automatically on macOS, Linux, and Windows; no shell-specific script is required. It does not send financial data anywhere and does not modify browser-stored financial data.

You can run the same update manually:

```sh
npm run update
```

## Privacy

- No accounts
- No financial service integrations
- No analytics or telemetry
- No server-side financial storage
- No financial data in the GitHub repository
- Backup files are ignored by Git

Export backups regularly from **Settings → Export JSON backup**. Store backup files outside this project folder.

If you clear browser storage, locally entered financial data will be removed unless you imported a backup.

## Calculator verification

Formulas, assumptions, source links, and reference cases are documented in:

```txt
docs/calculator-formulas.md
```

Automated tests for those reference cases live in:

```txt
src/tests/calculations.test.ts
```

## Repository

```txt
https://github.com/ParkerCannon/Finance-ThinkDash.git
```
