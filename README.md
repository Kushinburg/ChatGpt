# Independent Store Finder

Independent Store Finder is a web app for jewelry prospecting. Enter a U.S. ZIP code, review nearby jewelry stores, and export results to CSV.

## Fast start for Windows (one-click launcher)

This project includes a launcher:

- `launch-independent-store-finder.bat`

Double-clicking it will:

1. Check PowerShell, Node.js, npm, and internet connectivity
2. Install Node.js LTS with `winget` if Node is missing
3. Download/update app files from a configurable ZIP source URL
4. Run `npm install` when dependencies are missing/changed
5. Start the app locally
6. Open your browser automatically

## Required launcher files

For distribution, include these files together:

- `launch-independent-store-finder.bat`
- `windows-bootstrap.ps1`
- `bootstrap-config.json`

If one file is missing, launcher startup will fail.

## Configure source URL (required)

Before first use, edit `bootstrap-config.json` and set `zipUrl` to a real source ZIP URL for your app repository/release.

Example (GitHub branch ZIP):

```json
{
  "zipUrl": "https://github.com/YOUR-ORG/YOUR-REPO/archive/refs/heads/main.zip",
  "installRoot": "%LOCALAPPDATA%\\IndependentStoreFinder",
  "updatePolicy": "refresh",
  "nodePackageId": "OpenJS.NodeJS.LTS"
}
```

> `zipUrl` must be valid. The launcher stops with a clear message if it is empty or unreachable.

## Local install location

By default, the launcher stores the app in:

- `%LOCALAPPDATA%\IndependentStoreFinder\app`

Downloaded archives are kept under:

- `%LOCALAPPDATA%\IndependentStoreFinder\downloads`

You can change `installRoot` in `bootstrap-config.json`.

## Update behavior

Controlled by `updatePolicy` in `bootstrap-config.json`:

- `refresh` (default): download and mirror latest ZIP contents each launch
- `reuse`: skip ZIP download if an existing app folder already exists

## Port behavior

- Launcher checks port `3000`
- If busy, it tries the next free port up to `3020`
- Browser opens automatically to the chosen URL

## First run requirements

- Internet is required on first run (Node install, ZIP download, npm install)
- `winget` is required for automatic Node installation
- If `winget` is not available, launcher opens Node download page and tells user what to do
- Admin rights may be required on some systems for software installation policies

## Normal end-user usage

1. Double-click `launch-independent-store-finder.bat`
2. Wait for setup messages
3. Browser opens to `http://localhost:<port>`
4. Enter ZIP and click **Search**
5. Click **Export CSV** to download results

No manual npm commands are required during normal use.

## CSV export behavior

- Download is browser-based (no server file storage)
- Filename format: `independent-store-finder-{zip}-{YYYY-MM-DD}.csv`
- Export includes all visible results and required fields
- Values are CSV-escaped and null-safe

## Manual developer run (optional)

If you prefer terminal-based execution:

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`.

## Build and quality checks

```powershell
npm run typecheck
npm run lint
npm run build
```

Production run:

```powershell
npm run build
npm run start
```

## Failure handling built into launcher

The launcher gives clear guidance for:

- missing PowerShell
- missing Node/npm
- no internet
- failed ZIP download/extraction
- failed npm install
- invalid config URL
- busy port range (3000-3020)
- browser auto-open issues

## Uninstall

1. Close launcher/dev terminal if running
2. Delete install root folder (default):
   - `%LOCALAPPDATA%\IndependentStoreFinder`
3. Optionally remove Node.js from Windows Apps settings if no longer needed

## Limitations of `.bat` bootstrap approach

- `.bat` + PowerShell launcher still relies on internet and external package sources
- Automatic Node installation depends on `winget` availability and policy permissions
- This is a launcher for a local web app, not a packaged `.exe` desktop app
- Fully static hosting is not recommended because ZIP geocoding/business lookup/website analysis rely on server-side runtime APIs
