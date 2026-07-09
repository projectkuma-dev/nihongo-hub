# Deploy & Install — Nihongo Practice Hub PWA

All files live in this `nihongo-pwa/` folder. They are plain static files — no build step.

```
nihongo-pwa/
├─ index.html          app shell (inline CSS)
├─ app.js              logic: modes, SRS, XP, streak, backup
├─ seed.js             510 vocab + 10 grammar + 8 scenarios (built from your class notes)
├─ manifest.json       PWA manifest
├─ sw.js               service worker (offline cache)
├─ icons/              192 / 512 / maskable-512
├─ DEPLOY.md           this file
```

## Deploy to GitHub Pages

**Option A — new repo just for the app (cleanest):**
1. Create a repo, e.g. `nihongo-hub`.
2. Copy the **contents** of this `nihongo-pwa/` folder into the repo root (so `index.html` is at the top level).
3. Push. Then repo → **Settings → Pages → Source: Deploy from a branch → `main` / root**.
4. Wait ~1 min. Your URL: `https://<username>.github.io/nihongo-hub/`.

**Option B — add to an existing Pages repo:**
1. Drop this whole `nihongo-pwa/` folder into the repo and push.
2. URL: `https://<username>.github.io/<repo>/nihongo-pwa/`.

The paths in `manifest.json` and `sw.js` are all **relative** (`./`), so the app works under any subpath — no edits needed.

## Install on your Android phone
1. Open the Pages URL in **Chrome**.
2. Tap **⋮ → Add to Home screen** (Chrome may also show an "Install app" banner).
3. Launch from the new 日 icon — it opens standalone, no browser bar.

## Migrate your streak
The old Cowork artifact stored your XP/streak in its own browser storage, which doesn't transfer automatically. On first launch:
- Tap **Stats ⚙** on the home screen and type in your current **streak / level / XP**, or
- If you kept a JSON backup, tap **Restore ⬆**.

## Verification checklist
- [ ] Loads at the Pages URL over HTTPS.
- [ ] Chrome shows "Add to Home screen" / install option (means manifest + SW are valid).
- [ ] Installs with the 日 icon + name "Nihongo Practice Hub".
- [ ] Launches standalone (no address bar).
- [ ] **Offline test:** load once, turn on airplane mode, reopen — app still loads and works.
- [ ] Do a Flash session → XP and streak update on the home screen.
- [ ] Force-close and reopen → progress persists.
- [ ] **Backup ⬇** then **Restore ⬆** the file → data round-trips.

## Notes / tradeoffs
- **Storage:** uses `localStorage` (a few KB for hundreds of words — well within limits). Backup/restore is your cross-device bridge since we chose local-only.
- **Reminders:** daily nudges stay with your existing 6:30am scheduled task. PWA push would need a backend; out of scope for v1.
- **Updating the app:** just push new files to GitHub. The service worker serves the cached copy instantly but re-fetches in the background, so your phone picks up changes on the next launch automatically — no version bump needed.
- **Growing the built-in deck:** add words to `seed.js` and redeploy. **Merge-on-load** means every device automatically picks up the new seed words on next open (matched by romaji+English), without disturbing your XP, streak, SRS schedule, or words you added yourself. You'll see a "🌱 +N new words added" note.
