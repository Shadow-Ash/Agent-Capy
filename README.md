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

## Private playtest reports

Local npm start loads .env.local if present. Set CAPY_ADMIN_TOKEN to a long random value in the server environment before starting or deploying. Visit /stats.html and enter that value. Never put credentials in client code. Local npm start appends to capy-events.log outside dist. Rotate this private file as needed. Use HTTPS outside localhost.

Vercel needs UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN (or KV_REST_API_URL and KV_REST_API_TOKEN) for persistent reports. Without storage the function only emits event logs. Redis keeps the last 1,000 events, aggregate totals and unique ID sets. The dashboard displays the latest 200. Use a dedicated database, apply hosting rate limits and clear playtest data after review.

Players get random browser IDs. We collect event, device category, OS family, browser family and timestamp. Privacy signals GPC and DNT disable telemetry. No real names or reliable cross-device identity. Events are self-reported and may be lost offline or spoofed. Counts are for playtesting only.
