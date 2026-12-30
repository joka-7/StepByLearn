# StepByLearn

An **offline-first, cloud-AI, step-by-step learning platform** — a pure browser
web app. Generate a structured learning path for any topic with your choice of
Anthropic Claude, OpenAI, Groq, or Google Gemini, schedule it onto a calendar,
and track your progress. Everything is stored locally in your browser
(IndexedDB) for privacy and full offline use, and can optionally sync to your
**own Google Drive** — never to a StepByLearn server, because there isn't one.

No backend, no server, no database to install. Just `npm install && npm run dev`.

## Screenshots

**Home** — describe a topic, your level, and your background, and
generate a full curriculum; the sidebar tracks every course you've built:

![Home screen with the AI generation form and course library](docs/screenshots/dashboard.png)

**Study Desk** — work through a path step by step, with key concepts,
the primary material link, and any extra resources for the step in view:

![Study Desk showing curriculum progression and a study milestone](docs/screenshots/study-desk.png)

**Study Calendar** — every scheduled step lands on its date, so a course reads
as a plan instead of a checklist:

![Study Calendar with steps scheduled across the month](docs/screenshots/calendar.png)

**My Analytics** — lessons completed, content medium breakdown, and overall
course progress:

![My Analytics showing lessons completed and content medium breakdown](docs/screenshots/analytics.png)

**Build a Course Yourself** — skip AI generation entirely and hand-build a
curriculum step by step:

![Form for building a course by hand](docs/screenshots/manual-builder.png)

**Settings** — pick a provider and paste your own API key; it's stored only in
your browser and sent straight to that provider, never to a StepByLearn server
(there isn't one):

![Settings modal with provider and API key fields](docs/screenshots/settings.png)

To regenerate these images locally:

```bash
npm run dev -- --port 5173 --strictPort   # in another terminal
npx playwright test e2e/screenshots.spec.ts
```

## Highlights

- **Pure web app** — Vite + React + TypeScript. Runs from `npm run dev` or
  deploys as a static site to any host (Netlify, Vercel, GitHub Pages, S3…).
- **Local-first storage** — all paths, steps, calendar dates, and progress live
  in the browser's **IndexedDB** (via Dexie) and work with no network.
- **Optional sync to your own Google Drive** — "Connect Google Drive" mirrors your
  courses into the app's hidden Drive folder (`drive.appdata`), which only this
  app can read. The operator has no copy of anyone's courses. Each device writes
  its own file and edits made to one course on two devices are merged step by
  step; deletes are tombstones.
- **Cloud AI, your choice of provider** — generation calls **Anthropic, OpenAI,
  Groq, or Gemini directly from the browser**, using a key you paste into
  Settings (stored only in your browser). No server, no vendor SDK — backed by
  the shared [`modeldispatcher-browser-agent`](https://github.com/joka-7/ModelDispatcher/tree/main/clients/browser-agent)
  package (also used by JobFlowTracker/KanDOne/HighFive).
- **Resilient parsing** — a defense-in-depth JSON healer cleans fragile model
  output (code fences, prose, stray text) into validated domain models.
- **Fully offline after generation** — browsing paths, marking steps done,
  scheduling, and progress/streaks all work with no network.
- **Today** — the first screen shows the step to continue with and whatever else is due, from every
  course.
- **Backup file** — Settings saves every course and its progress to one file, and restores it on any
  device. API keys are not in it.
- **Hand a course to Az Kavanu** — "Export for Az Kavanu" (under Export on the study desk) saves the course as a
  file that the Az Kavanu study-scheduling app imports as a track with a schedule and reminders.
- **Start from another app** — a link like `/#course=1&topic=Fractions&background=For+a+test` opens
  the course form filled in. The text stays in the browser, and nothing is created until you ask.
- **No API key needed** — in Settings, switch to "Free AI app (copy & paste)": the app writes the
  prompt, you ask ChatGPT, Claude, Gemini or Groq, and paste the reply back. Generating a course,
  adding steps and fixing a step all work this way, and it is remembered across visits.
- **Explain a step** — on any step, ask an AI to explain it and its links (API key or free AI app);
  the answer is saved with the step.
- **Check what the AI gives you** — a Settings choice for AI steps: *All at once* (default), *Review
  first* (a checklist; only ticked steps are saved) or *One at a time* (the AI proposes a step, you
  approve it or ask for another). Steps far from the length you asked for are flagged.
- **English, Hebrew and French** — the language follows the browser and can be changed in
  Settings; Hebrew mirrors the layout right-to-left. The app's text lives in `src/i18n/`, and the
  AI is asked to write generated courses in the chosen language. The privacy page has a version
  for each language (`public/privacy.he.html`, `public/privacy.fr.html`). Only a provider's own
  error text and low-level diagnostics stay as they come.

## Architecture

Layered with a single direction of dependency:

```
components → services → { ai, repositories } → domain
```

- `src/domain` — pure types + id generation (no I/O).
- `src/db` + `src/repositories` — Dexie/IndexedDB persistence behind repository
  functions (swap storage without touching the rest).
- `src/ai` — the resolver (backed by `modeldispatcher-browser-agent`,
  the shared multi-provider browser client), prompts, and the JSON healer.
- `src/sync` — optional Google Drive sync: the Drive client and merge rules
  (`driveSync.ts`, `driveDocument.ts`) and the engine that mirrors the local
  store with Drive (`pathDriveSync.ts`).
- `src/services` — use-cases: generation, calendar scheduling, progress.
- `src/components` + `src/App.tsx` — React UI, reactive via Dexie live queries.

See [`docs/HLD.md`](docs/HLD.md) and [`docs/LLD.md`](docs/LLD.md) for the full design, and
[`docs/STRUCTURE.md`](docs/STRUCTURE.md) for the annotated file tree:

<!-- BEGIN GENERATED TREE (depth=1 entries=all) -->
```text
StepByLearn/
├── .github/
├── android/               # Android app: the Capacitor native project (template plus a few deliberate…
├── docs/
├── e2e/
├── public/                # Static assets + PWA manifest
├── src/
├── .ai                    # Ogen-ai submodule — the shared source of rules, skills and the ai-sync…
├── .ai-sync-state.json    # Which generated files ai-sync owns, so a re-run never overwrites a…
├── .env.local.example
├── .gitignore
├── .gitmodules
├── .prettierignore
├── .prettierrc
├── AGENTS.md              # The compiled coding rules every AI assistant reads — generated, do not…
├── CLAUDE.md              # Claude Code's copy of AGENTS.md (generated)
├── GEMINI.md              # Gemini CLI's copy of AGENTS.md (generated)
├── LICENSE
├── README.md              # StepByLearn
├── SECURITY.md            # Security Policy
├── ai-config.toml         # Which rule fragments and target tools ai-sync compiles for this repo
├── capacitor.config.json  # Capacitor app id, name and the web build folder to wrap
├── eslint.config.js
├── index.html
├── package-lock.json
├── package.json
├── playwright.config.ts
├── tsconfig.json
├── vercel.json
├── vite.config.ts
└── vitest.config.ts
```
<!-- END GENERATED TREE -->

## Quick start

```bash
npm install
npm run dev        # opens http://localhost:5173
```

Then click **Settings** (top-right), pick a provider (Anthropic, OpenAI, Groq,
or Gemini), paste its API key, and generate a path. Each provider's console
link and key format are shown right in the Settings panel.

### Build / deploy

```bash
npm run build      # outputs static files to dist/
npm run preview    # serve the production build locally
```

Deploy the contents of `dist/` to any static host.

### Optional: Google Drive sync

Sync is off unless the build has an OAuth client ID, and the "Connect Google
Drive" button is hidden without one. To enable it, in a Google Cloud project:

1. Enable the **Google Drive API**.
2. Add the `https://www.googleapis.com/auth/drive.appdata` scope (non-sensitive,
   so no verification) and publish the OAuth consent screen to production.
3. Create an OAuth client of type **Web application** and add your site's
   origin (and `http://localhost:5173` for local dev) under *Authorized
   JavaScript origins*.
4. Set `VITE_GOOGLE_CLIENT_ID` to that client ID (`.env.local` locally, the
   host's environment variables when deploying). See `.env.local.example`.

### Content-Security-Policy

The production build ships a strict Content-Security-Policy (`src/csp.ts`, injected into the
HTML at build time, so it also covers the Android app's copy). Your API keys and Drive token
live in browser storage, so inline and `eval`'d script is forbidden and the page may only talk
to the AI providers, Google sign-in and Drive, and itself. This limits the damage of an
injected script but does not remove it: those hosts accept requests made with anyone's
credentials, so a script could still send data to an account it controls there. The one practical effect: an
Ollama server on another machine (a URL other than `localhost:11434`) is blocked unless you
allow its origin when building, e.g. `CSP_EXTRA_CONNECT_SRC=http://192.168.1.20:11434 npm run build`
(space- or comma-separated origins, no paths or wildcards).

### Android app

The same web app ships as an Android app (package `io.github.joka7.stepbylearn`),
wrapped with [Capacitor](https://capacitorjs.com). Your courses stay in the app's
own storage and sync to your Google Drive exactly as on the web. Differences:

- **Sign-in** goes through Android's own Google sign-in (Google refuses its browser
  popup inside a WebView), which can also renew the Drive token silently
  (`src/sync/nativeGoogleAuth.ts`).
- **No service worker**: the app ships its own files and updates by reinstalling.
- **Android backups are off** (`allowBackup="false"`), so Google's device backup
  can't copy your session or courses.

The *Android* workflow (`.github/workflows/android.yml`) builds and signs the APK on
every push and pull request, and publishes it on `main` at
`https://github.com/joka-7/StepByLearn/releases/latest/download/StepByLearn.apk`.
One-time setup it needs, none of which is in the repo:

1. In the same Google Cloud project as the web client, create an OAuth client of type
   **Android** with package `io.github.joka7.stepbylearn` and the SHA-1 of your
   signing key (the workflow prints it in its log as `Signing key SHA1:`, or run
   `keytool -list -v -keystore <your>.jks`). Google matches it to the Web client ID.
2. Create a permanent signing key (`keytool -genkeypair -keystore stepbylearn-release.jks
-alias stepbylearn -keyalg RSA -keysize 2048 -validity 10000`) and keep the `.jks` and
   its password somewhere safe: an APK signed with a different key can't be installed
   over the old one, and the SHA-1 above is tied to it.
3. In *Settings → Secrets and variables → Actions*: add the secrets
   `ANDROID_KEYSTORE_B64` and `ANDROID_KEYSTORE_B64_2` (the base64 of the `.jks`, split in
   two halves because some clipboards cut long lines) and `ANDROID_KEY_PASSWORD`, and the
   variable `VITE_GOOGLE_CLIENT_ID` (the Web client ID).

To work on it locally: `npm run build && npx cap sync android`, then open `android/` in
Android Studio. `android/` contains only the native project; the web build is copied in
by `cap sync` and not committed.

## Privacy & the API key

This is a single-user, local-first tool. Your API key is stored in the browser's
`localStorage` (or, if you tick **Forget my keys when I close this tab** in Settings, only
until the tab closes) and sent **only** to your chosen provider's own API on the direct
generation call — there is no StepByLearn server to receive it. Because you
supply your own key on your own machine, a direct browser-to-provider call is
an acceptable trade-off for a zero-backend app.

If you connect Google Drive, your courses (not your API keys) are written to
the hidden app-data folder of **your** Drive, using a token limited to that
folder. Signing out removes your courses from the device (they stay in Drive),
and **Delete my synced data** deletes every sync file and revokes the app's
access. Course content you generate also passes through the AI provider you
chose, under that provider's terms.

## Scripts

| Script                 | Purpose                          |
| ---------------------- | -------------------------------- |
| `npm run dev`          | Start the dev server             |
| `npm run build`        | Type-check and build to `dist/`  |
| `npm run preview`      | Serve the built site             |
| `npm run typecheck`    | Type-check only                  |
| `npm run lint`         | Lint with ESLint                 |
| `npm run format`       | Format with Prettier             |
| `npm run format:check` | Check formatting without writing |
| `npm test`             | Run the unit test suite (Vitest) |
| `npm run test:watch`   | Run tests in watch mode          |
| `npm run test:e2e`     | Build, then run the end-to-end tests (Playwright) |

## License

See [LICENSE](LICENSE).
