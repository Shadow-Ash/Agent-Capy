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

## Documentation

- [Documentation](https://drive.google.com/file/d/1zCt7wgPSWtadZt9A_WqI37hD-BaxJu3N/view?usp=sharing)
- [Technical](https://drive.google.com/file/d/1M_yXAvPFpGoaSsrb2u1_Mtef4e5ZD2Di/view?usp=sharing)

## Playtest Analytics

Supabase records anonymous gameplay activity to help us understand how many players have tried Agent Capy. No names or personal identities are collected.

## License

Free to play and evaluate for personal use. Modification, redistribution, and commercial reuse require prior written permission. See [LICENSE](LICENSE). Third-party components retain their respective licenses.
