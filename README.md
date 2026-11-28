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

- Node.js LTS
- npm
- Git
- GitHub CLI (`gh`) for first-time authentication

## Setup

```powershell
npm install
```

Authenticate GitHub once if you have not already:

```powershell
gh auth login
```

## Development

Start Vite and the localhost update server together:

```powershell
npm run dev
```

Open:

```txt
http://localhost:5173
```

The update API runs separately on `127.0.0.1:4173` and is proxied through Vite during development.

## Production build and local run

```powershell
npm run build
npm start
```

Open:

```txt
http://127.0.0.1:4173
```

## Checks

Run all repository checks:

```powershell
npm run check:all
```

Individual checks:

```powershell
npm run check:privacy
npm run lint
npm run test
npm run build
```

## Updating from GitHub

In the app, go to **Settings → Update from GitHub**.

The button calls a localhost-only endpoint that runs:

```powershell
git pull --ff-only origin main
npm ci
npm run build
```

It does not send financial data anywhere. It also does not modify browser-stored financial data.

You can run the same update manually:

```powershell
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
https://github.com/ParkerCannon/Finance-Dashboard.git
```
