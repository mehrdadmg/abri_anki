# My Anki

A small offline-first flashcard app (Anki-style spaced repetition with FSRS) for German vocabulary with Persian and Russian meanings.
All data stays in your browser (IndexedDB). Installable as a PWA on desktop and phone.

## Develop

```
npm install
npm run dev        # http://localhost:5173
npm test           # unit + component tests
npm run typecheck
npm run build      # production build in dist/
```

Local build under a sub-path (as on GitHub Pages). In Git Bash, turn off path conversion or `/my-anki/` becomes a Windows path:

```
MSYS_NO_PATHCONV=1 BASE_PATH=/my-anki/ npm run build
npx vite preview --base /my-anki/
```

In PowerShell: `$env:BASE_PATH='/my-anki/'; npm run build`

## Deploy to GitHub Pages

1. Create a GitHub repository (e.g. `my-anki`) and push this project's `main` branch to it.
2. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Every push to `main` runs `.github/workflows/deploy.yml` (tests, build, deploy).
   The app is served at `https://<your-user>.github.io/<repo-name>/`.

On your phone, open that address once, then use **Add to Home Screen** (iPhone: Share menu; Android: browser menu → Install app).

## Import format

One entry per line: `"German";"back"`, where the back is the Persian meaning, Russian meaning and a German example glued together;
they are split automatically by script. Four fields (`"German";"Persian";"Russian";"Example"`) and tab-separated lines also work.

## Moving data between devices

Settings → **Export backup** saves a `.json` file. On the other device, Settings → **Restore from file** replaces that device's data with the file.
