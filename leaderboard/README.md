# Leaderboard Frontend

See the [Gen 2 development notes](../docs/gen2/README.md) for architecture,
feature behavior, local setup, deployment, testing, and future development.

## Amplify Auth Note

The shared Amplify client imports `leaderboard/amplify_outputs.json` before
creating the Data client. Generate that file for the existing staging backend
before starting or building the app. The predev/prestart/prebuild hooks also
copy it to `public/`. See [local setup](../docs/gen2/local-development.md).

This repo is not using local `ampx sandbox` right now. The current validation
path for auth is the Amplify Console branch deployment, which generates
`amplify_outputs.json` for the hosted environment.

## Available Scripts

In the `leaderboard` directory:

### `npm run dev`

Starts the Vite dev server.

Open http://localhost:5174. The server uses a strict port.

### `npm start`

Alias for the Vite dev server.

### `npm run build`

Builds the app for production into `dist/` and generates `dist/sw.js`.
The service worker caches public app files and serves the cached app shell on
offline navigation. If the shell is unavailable, it falls back to `offline.html`.
It does not cache Amplify, ESPN, or account data; sign-in and live player data
still require a working connection. Players can open **Install App** below Rules in
the desktop sidebar or mobile drawer; browsers that support an install prompt
show a button there, and other browsers show manual installation steps.

The app icons are generated from `public/branding/bobs-bowl-games-icon.png`.

After replacing that source image, run this from the `leaderboard` directory
on Windows and commit the generated PNG and ICO files:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/generate-brand-icons.ps1
```

### Rules & Prizes

Each player with an active entry in the current season adds $5 to the prize pool, paid or unpaid. Duplicate entries for a player count once. The server-side `prizePoolSummary` query returns the total entry count, confirmed paid count, prize pool, and saved payouts without exposing individual payment records. **Admin → Payouts** shows fees collected separately, calculated from the confirmed paid count.

Administrators enter four dollar amounts for 1st through 4th place. Zero-dollar places are allowed. When an admin publishes, the server recalculates the pool and requires the four amounts to total it exactly before saving integer cents in `SeasonPayout.payoutConfigJson`. If the number of entries changes, saved dollar amounts stay fixed until an admin publishes a new allocation. Payment status changes alone leave the pool unchanged. Existing percentage records remain readable until replaced by an admin. Rules and Leaderboard display saved amounts.

### `npm run preview`

Serves the production build locally from `dist/`.

### `npm test`

Runs the focused entry, picks, leaderboard, schedule, dashboard, seed,
secure-picks, registration, season-experience, and PWA offline suites. See the
[test map](../docs/gen2/testing.md).
