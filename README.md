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

## Playtest analytics (Supabase)

The game sends anonymous, bounded event batches to its own write-only API. The server validates the records and inserts them into Supabase Postgres; repeated event IDs are ignored. No public dashboard or read API exists.

### Configure production

1. Create or open a [Supabase project](https://supabase.com/dashboard). Enable the Data API for the public schema if it is disabled.
2. Open SQL Editor, paste the complete contents of [supabase.sql](supabase.sql), and run it. The transaction creates the analytics table, indexes, row-level security and private summary views. It can be run again without clearing existing rows.
3. From the project **Connect** dialog copy the Project URL. From **Settings > API Keys > Publishable and secret API keys**, create or copy a dedicated secret key (starts with `sb_secret_`).
4. In Vercel project settings, configure these Production environment variables. Keep the key server-only.

| Variable              | Value                                         |
| --------------------- | --------------------------------------------- |
| `SUPABASE_URL`        | `https://<project-ref>.supabase.co`           |
| `SUPABASE_SECRET_KEY` | Server secret key beginning with `sb_secret_` |

5. Redeploy, open the game and start a mission. Check Table Editor > `agent_capy_events`. Use the views below to inspect totals, players and devices. See [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys) and [Vercel environment variables](https://vercel.com/docs/environment-variables/managing-environment-variables).

Use a dedicated Supabase project for analytics when practical. Never expose the secret key in JavaScript, public environment variables or source control. Browser roles have no access to analytics rows, and the server has no read route. A missing or failed Supabase configuration returns a retryable error, not a false successful write. Enable hosting rate limits if needed for the public ingestion endpoint.

### Inspect data in Supabase

| Database object       | Contents                                                                                                                                                         |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `agent_capy_events`   | Event, anonymous player and attempt UUIDs, level, device, OS, browser, client event time, database receipt time, active/remaining seconds and defeat/exit reason |
| `agent_capy_overview` | Unique browsers, starts and clears by level, defeats, abandoned attempts, completions and average clear times                                                    |
| `agent_capy_players`  | Per-browser play counts, outcomes and first/last seen                                                                                                            |
| `agent_capy_devices`  | Grouped device, OS and browser activity                                                                                                                          |

### Local development and privacy

Copy `.env.example` to `.env.local` and supply a test Supabase project URL and secret key if you want to record local playtest events. Without credentials, gameplay remains available and unsent events are retried. Use a separate test project to avoid mixing development data with production.

DNT and Global Privacy Control disable telemetry. The game does not collect names, IP addresses or device fingerprints; hosting providers may keep their own access logs. Anonymous IDs identify browser storage, not verified people. Gameplay events and client timestamps are self-reported, may be delayed or lost, and are not anti-cheat evidence. Queued events are limited to 120 per browser; retries use stable event IDs. Closing a tab leaves an attempt unfinished. Set an appropriate retention period and keep analytics private.

Run `npm test` for gameplay and telemetry tests. Run `npm run preview` with the local server running for the Chrome browser smoke test.
