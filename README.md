<p align="center">
  <img src="assets/branding/game-logo.png" alt="Agent Capy" width="340">
</p>

<p align="center"><strong>One capybara. One secret mission.</strong></p>

Deep beneath the city, a mad scientist is preparing an experiment that could change the world forever. At spy headquarters, Agent Capy receives his most dangerous assignment yet.

Armed with nothing but his courage and emerald cape, he enters a heavily guarded laboratory. His mission is simple: recover the access card, evade the security dogs, and make it to the elevator before time runs out.

<p align="center">
  <img src="runtime-assets/capy-portrait.png" alt="Agent Capy" width="180">
  <img src="assets/enemies/scientist-reference.png" alt="The mad scientist" width="230">
</p>

## Play

**Live demo:** https://agent-capy.vercel.app/

Play The Secret Entrance and The Forbidden Laboratory. Find the keycard, ride the elevator and stop the scientist. Level 2 unlocks after the first escape.

- Mobile: swipe to move or turn; tap to stop.
- Desktop: hold WASD or arrow keys.

## Run locally

Requires Node.js 24 and npm.

```bash
git clone https://github.com/Shadow-Ash/Agent-Capy.git
cd Agent-Capy
npm ci
npm run build
npm start
```

Open [http://localhost:5173](http://localhost:5173).

For deployment, import this repository into Vercel. The build configuration is included.

Run `npm test` for the automated tests. The original character artwork and normalized runtime sprites are retained for reproducible builds.

## License

Free to play and evaluate for personal use. Modification, redistribution, and commercial reuse require prior written permission. See [LICENSE](LICENSE). Third-party components retain their respective licenses.

## Playtest analytics

The private dashboard is at [`/stats.html`](https://agent-capy.vercel.app/stats.html). Enter the server's admin token to view the report. Each level entry and retry is an attempt; successful clears, defeats, abandonment via the menu or restart, and prototype completion are recorded separately.

### Connect Google Sheets (Vercel)

1. In [Google Cloud Console](https://console.cloud.google.com/), select or create a project and [enable the Google Sheets API](https://console.cloud.google.com/apis/library/sheets.googleapis.com).
2. Create a dedicated [service account](https://console.cloud.google.com/iam-admin/serviceaccounts), then create a JSON key under its **Keys** tab. No project-wide IAM role or domain-wide delegation is needed.
3. Open the [Agent Capy analytics spreadsheet](https://docs.google.com/spreadsheets/d/1gAOPLuUMiMn3aHblFgAaVR7n_XbHwjc8xc4W7krkuWI/edit). Share it with the JSON file's `client_email` as **Editor**. Keep the spreadsheet private; the service account needs access only to this workbook.
4. In Vercel project settings, add the following **Production** environment variables.

| Variable | Value |
| --- | --- |
| `GOOGLE_SHEETS_CREDENTIALS` | Entire downloaded service-account JSON (secret). |
| `CAPY_ADMIN_TOKEN` | Long random token (secret), used on the stats page. |
| `GOOGLE_SHEETS_SPREADSHEET_ID` | Optional. Defaults to the Agent Capy spreadsheet above. |

5. Redeploy the project. Open the game, start a mission, and check that the **Agent Capy Events** tab is created and contains a new event. Test `/stats.html` with the admin token. Existing tabs are left untouched.

Use `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` to generate a private admin token. Never commit the JSON key, token, or local logs. Use Vercel's secret environment settings. See [Google service accounts](https://developers.google.com/identity/protocols/oauth2/service-account) and [Vercel environment variables](https://vercel.com/docs/environment-variables/managing-environment-variables).

Old Redis configuration is no longer used. Existing historical Redis records are not automatically migrated. If credentials are absent or Google denies access, production returns a storage error rather than claiming a successful write.

### Local development

Copy `.env.example` to `.env.local` and set a private `CAPY_ADMIN_TOKEN`. Without Google credentials, `npm start` stores events in a local ignored JSONL log. With Google credentials, the same Sheets integration runs locally; use a separate test spreadsheet for development.

### Data and privacy

- Recorded: random anonymous browser ID, attempt/event IDs, level, event outcome, device category, OS, browser, received timestamp (UTC), active play time, remaining time and defeat/exit reason.
- Dashboard: unique browsers, attempts by device and by player, defeats, level clears, prototype completions, average clear timings and recent events.
- DNT and Global Privacy Control disable telemetry. No real names, IP addresses or fingerprinting are collected by the game. Hosting providers may maintain their own access logs.
- Queued events retry after a connection failure (bounded to 120 events per browser). Reports deduplicate event IDs; offline events can be delayed or lost. Closing a tab leaves an attempt unfinished. These are self-reported playtest statistics, not anti-cheat or verified identities.
- Keep sheet and dashboard access private. Set a retention period and review/delete playtest records when no longer needed.

Run `npm test` for gameplay, API, report and mocked Sheets tests. Run `npm run preview` with the local server running for browser smoke tests (Chrome required).
