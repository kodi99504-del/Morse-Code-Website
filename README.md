# Morse Odyssey

A local-first Morse transmission trainer. Connect an electronic Morse trainer and physical paddle, put your device microphone near its speaker, and transmit the challenge shown on screen. The site decodes the **audio from the microphone**; it does not use speech recognition or the expected sentence to decode a signal.

## Run locally

Requires Node.js 20.19+ or 22.12+ and npm.

```bash
npm ci
npm run dev
```

Open the URL printed by Vite, including the /Morse-Code-Website/ path. `localhost` is a secure context for browser microphone access. To test from another device on your network, serve the site through **HTTPS**; a plain `http://192.168.x.x` URL cannot access `getUserMedia` in modern browsers. Use a valid certificate and a trusted HTTPS host when deploying. Safari on iPhone and iPad requires a user tap on **Start listening** before audio starts.

```bash
npm test
npm run build
npm run dev -- --host 0.0.0.0
```

`dist/` is the production static site. Serve it over HTTPS at `/Morse-Code-Website/`. Navigation stays on the same page. The PWA service worker precaches the app, decoder worklet, icons, and offline training content. Install from the browser's app or Add to Home Screen menu where supported.

## Publish on GitHub Pages

1. In [Pages settings](https://github.com/kodi99504-del/Morse-Code-Website/settings/pages), select **GitHub Actions** under **Build and deployment → Source**. Pages must be available for the current repository visibility and plan.
2. Push or merge the app and [deployment workflow](.github/workflows/pages.yml) into `main`. The workflow runs tests and builds with Node 24, then publishes only `dist/`. Guest play requires no configuration. For optional cloud features, set the two public Supabase variables below as repository Actions variables before building.
3. Check **Actions → Deploy Morse Odyssey to Pages**. You can also use **Run workflow** on `main` to redeploy.
4. After deployment succeeds, open [Morse Odyssey](https://kodi99504-del.github.io/Morse-Code-Website/).

To check the production build locally, run `npm run build` followed by `npx vite preview` and open the project path printed by Vite.

## Microphone calibration

1. In **Settings → Decoder & microphone**, choose the input device and open the calibration wizard.
2. Allow microphone access. Leave echo cancellation, gain control, and noise suppression disabled if your browser supports those constraints.
3. Stay quiet for the ambient sample, then transmit several dots and dashes at your normal paddle speed.
4. Transmit `TEST`. Check the decoded result and save the measured frequency, noise threshold, and WPM.
5. Start a practice round and inspect **Decoder diagnostics**. If the signal is weak, move the microphone nearer the trainer speaker, lower room noise, or adjust sensitivity. Frequency can be auto detected or set manually from 200 to 2000 Hz. Speed presets and Farnsworth spacing are in Settings.

Do not let the trainer speaker output feed back through the site's own speakers. Site reward sounds are suppressed while listening. The actual microphone audio and recordings stay on the device by default. Recordings are stored in IndexedDB when enabled; account sync uploads progress only.

## Decoder

`public/tone-worklet.js` processes microphone samples in an `AudioWorklet`, in 12 ms windows. It runs a Goertzel narrowband detector over 200–2000 Hz in automatic mode or at the chosen frequency in manual mode. It measures amplitude relative to a rolling noise floor and broadband energy, then sends measurements timestamped from processed sample counts. `src/audio/microphone.ts` applies two-frame hysteresis and forwards tone edges to `src/lib/morse.ts`.

The timing parser uses `1200 / WPM` ms per dot, three units per dash, three for a character gap, and seven for a word gap, with adjustable tolerance and spacing. It maps complete International Morse patterns to characters independently of the challenge text. The scoring code uses edit-distance alignment afterward, so a missing or extra character does not mark all later characters wrong. The worklet and timing parser are tested with generated tone samples at several speeds, frequencies, and noise levels. Those automated tests do **not** replace testing with your specific physical paddle, trainer, room, and microphone.

## Progress and content

Guest play works immediately. IndexedDB stores progress, quests, owned cosmetics, campaign stars, sessions, and recordings. Settings are stored locally. **Settings → Profile & data** can export or import a JSON backup of progress, settings, and session history. Recordings are stored separately and are not included in that JSON backup.

The campaign includes 12 worlds and 300 levels. The offline library includes 1,200 common English words, 520 sentence templates and examples, plus custom text and word lists. The achievement catalog contains 100 tiered milestones; the shop contains 70 purchasable cosmetics, with additional boss titles earned in the campaign.

## Optional Supabase accounts and leaderboards

Guest and local personal-record leaderboards need no backend. For online accounts, create a Supabase project, run [`supabase.sql`](./supabase.sql) in its SQL editor, and provide these **public client** variables at build time:

```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
```

Enable email OTP or magic-link authentication in Supabase. The public `profiles` table contains leaderboard fields; private `saves` rows contain progress and are readable only by their owner. Do not put a service-role key in Vite variables. The app has no paid items and does not require an account to train.

## Project layout

- `src/audio/`: microphone capture and procedural feedback sounds
- `public/tone-worklet.js`: sample-based tone detection
- `src/lib/morse.ts`: Morse timing, alphabet, and alignment
- `src/lib/progression.ts`: XP, quests, achievements, shop, and campaign scoring
- `src/lib/storage.ts`: local IndexedDB persistence and backups
- `src/Training.tsx`: live transmission and results
- `src/Calibration.tsx`: microphone wizard
- `src/App.tsx`: navigation and application screens
