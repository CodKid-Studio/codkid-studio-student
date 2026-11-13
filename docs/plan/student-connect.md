# Plan: connect the student app to the platform API (S-01, S-02, S-03, S-05, S-06, S-07)

Branch: `feature/student-connect` (from `setup/student-connect-kit`, which holds the contract and design docs
and is not merged into `codkid-main` yet).

Contract: `docs/contracts/student-api.yaml` v1.0.0 (not changed here). Gaps: `docs/api-requests.md`.

## 1. Contract coverage

| Need | Endpoint | Status |
|---|---|---|
| Class list for login | `GET /student/tenants/{code}/classes` → `{classes:[{id,name}]}`; 404, 429 | ✅ |
| Students of a class | `GET /student/classes/{classId}/students` → `{students:[{id,firstName,displayColor}]}`; 404, 429 | ✅ |
| Picture-key login + lockout | `POST /student/login {classId,studentId,pictures[3]}` → `{token,expiresAt,student}`; 400, 401 `wrong_pictures`, 423 `locked`, 429 | ✅ (16 ids vs 9 in design → R-1) |
| QR card login | URL `?tenant&class&student`, child still taps pictures (Camera app or in-app Scan card) | ✅ (R-8) |
| Lesson bundle | `GET /student/lesson` → `{material{id,title,steps[{text,hints}]}, teacherBlocks, blockVisibility, starterUrl, latestSave}`; 401, 404 `no_lesson` | ✅ (no word list → R-5) |
| Load current work | `latestSave.url` in the lesson bundle (signed, 10 min) | ✅ |
| Auto-save `.sb3` + thumbnail | `PUT /student/projects/current` multipart `project`, `thumbnail` → `{saveId,savedAt}`; 400, 401, 404 | ✅ (no material id → R-2, no step → R-3) |
| Auto-save history | — | ❌ → R-4 |
| Logout | — (stateless JWT) | ⚠ client-only → R-6 |
| Tenant on a shared iPad | tenant code is a path param; no discovery | client config (below) |
| CORS | only `http://localhost:8601` allowed | ❌ for iPad on LAN → R-7 |

Checked against the running local API (`http://localhost:3000`): `/health` ok, tenant `demo` has class
"Demo – Monday" with student "Demo". Login was not tried (wrong tries count toward lockout).

## 2. Folders (all new code)

```
packages/scratch-gui/src/codkid/
  config/        runtime config loader (codkid-config.json + URL params), tenant memory
  api/           client.js (typed by JSDoc from the contract), errors.js, session.js (token)
  api/mock/      in-app mock that follows the contract (dev builds, ?codkidMock=1) + fixtures
  student-app/   root component: config → login → lesson → editor; logout
  login/         S-01 screen, class modal, picture grid, QR scanner
  pictures/      SVG asset files + id → asset map
  lesson/        lesson loader: bundle → project, block visibility, teacher blocks (API source)
  shell/         top bar, step card, My saves modal, toast
  autosave/      debounced saver, IndexedDB store, retry queue, status
  input-help/    number pad + word picker popovers, scratch-blocks field hook
  ui/            tokens.css, buttons, modal, Nunito font files (+ OFL licence)
packages/scratch-gui/static/codkid-config.json   runtime config (copied to build/static/)
packages/scratch-gui/test/unit/codkid/           jest unit tests
packages/scratch-gui/test/codkid-e2e/            Playwright tests + config
```

## 3. Upstream files to touch (all marked `// CodKid:`)

| File | Change | Lines |
|---|---|---|
| `src/playground/render-gui.jsx` | render `CodkidStudentApp` (which renders the GUI after login) instead of the plain GUI; drop the scratch.mit.edu logo link and `onbeforeunload` in student mode | ~10 |
| `src/components/gui/gui.jsx` | optional `codkidTopBar` prop replaces `<MenuBar>`; optional `codkidStepCard` prop rendered under the stage | ~8 |
| `src/containers/blocks.jsx` | install the input-help hook on the ScratchBlocks instance (1 call, 1 cleanup) | ~4 |
| `package.json` (scratch-gui) | add `jsqr` (QR decode, Apache-2.0) | 1 |
| root `package.json` | devDependency `@playwright/test`, script `test:e2e` | ~3 |

No change to scratch-vm, scratch-render, scratch-blocks. Everything else uses public APIs:
`vm.loadProject`, `vm.saveProjectSb3`, `vm.on('PROJECT_CHANGED')`, `vm.renderer.requestSnapshot`,
and project-state actions (`requestProjectUpload` / `onLoadedProject`) — the same path as the file uploader.

## 4. Runtime config

- `build/static/codkid-config.json` is fetched at start: `{ "apiBaseUrl": "http://localhost:3000", "tenantCode": null }`.
  One build works for every environment; deploys only replace this file.
- Tenant (school) on a shared iPad, first match wins:
  1. `?tenant=<code>` in the URL (QR card or a bookmark) → remembered in `localStorage`
  2. remembered tenant in `localStorage`
  3. `tenantCode` in the config
  4. none → a "Set up this iPad" screen for the teacher (school code field, saved in `localStorage`).
- `?codkidMock=1` (dev builds only) swaps the API for the in-app mock. Dropped from production builds.

## 5. Auth / token

- Token + student + expiresAt kept in memory and `sessionStorage` (tab-scoped: survives reload, gone when the tab closes).
- Every API error goes through one handler: 401 → save locally, clear session, back to login;
  network error → "offline", saves go to the queue; 429 → retry later.
- Logout: final save (local first, then upload try) → clear session → `setBlockVisibility(null)`,
  `unloadTeacherBlocks()` → reload the page (fresh VM and store, nothing of the old student left).

## 6. Auto-save and offline queue (S-07)

- Trigger: `PROJECT_CHANGED` → debounce 3 s; also on step change, logout, `visibilitychange: hidden`, `pagehide`.
- Each save: `vm.saveProjectSb3()` + stage PNG thumbnail (≤ 480×360) → **write to IndexedDB first**
  (`codkid-student` / `pending`, one entry per student + material: blob, thumbnail, step, localSavedAt) →
  upload → on success mark as uploaded with the server `savedAt`.
- Fail / offline: status **"Saved on this iPad"**; retry with backoff 2 s → 4 s → … → 60 s max, and right
  away on the `online` event. Only the newest copy is kept, so retries never send stale work.
- On login: if the local copy is not uploaded and newer than `latestSave.savedAt`, load the local copy and upload it;
  else load `latestSave`, else the starter. A local copy for another material is never uploaded (R-2).
- Status label: **Saving…** / **Saved** / **Saved on this iPad**.
- The store is behind a small interface, so unit tests use an in-memory store and Playwright covers IndexedDB.

## 7. Input help (S-05)

- Hook scratch-blocks `FieldTextInput.prototype.showEditor_` (number and text fields, teacher-block inputs too)
  on touch / coarse-pointer devices: open our popover next to the field instead of the keyboard.
- Number pad and word picker as in the design; **Type it** calls the original editor (normal keyboard).
- The new value is set through `field.setValue` so the VM gets the normal Blockly change event.

## 8. Test plan

- **Unit (jest 21, `test/unit/codkid/`):** API client (paths, bodies, error mapping), session storage,
  config/tenant resolution, picture mapping (all 16 ids), step logic, auto-save queue (debounce, offline,
  backoff, newer-local-wins, other-material guard), mock API rules.
- **E2E (Playwright, Chromium + WebKit, iPad landscape 1180×820, mock API):** login ok / wrong key / lockout →
  lesson opens with the right categories and teacher blocks → change a block → "Saved" → reload → work restored
  → offline → change → "Saved on this iPad" → online → uploaded.
- **Smoke (real API):** classes + students of tenant `demo`; skipped when `http://localhost:3000/health` does not answer.
  Login only when `CODKID_SMOKE_PICTURES` is set (to avoid lockout).
- Existing checks: `npm run test:lint`, `npm run test:unit`, `npm run build` in scratch-gui.

## 9. Phases (one commit each)

1. API client, session, config, mock
2. Login screen (S-01) + pictures + Nunito + QR
3. Lesson loading (S-02, S-03) + logout reset
4. Editor shell: top bar, step card (S-06)
5. Auto-save + offline queue + My saves (S-07)
6. Input help (S-05)
7. E2E + smoke tests, PR text

## 10. Mock test logins (`?codkidMock=1`)

Tenant `demo`, class "Class 3A": Aiko = star · fish · sun, Ben = apple · rocket · moon, Leo = always locked.

## 11. Decisions made while building (2026-11-14)

- **Own page `student.html`** (new webpack entry `src/codkid/student-app/entry.jsx`) instead of changing
  `index.html`: CI runs the upstream Selenium tests against `build/index.html`, which must stay the
  upstream playground. Deploy `student.html` as the site's start page.
- **No upstream default project**: the student app has no `HashParserHOC`, so the GUI stays in
  `NOT_LOADED` and the lesson project is the first project loaded (same path as the file uploader).
  A cover hides the editor until then.
- **Top bar height**: the upstream body expects a 3rem menu bar; `shell/shell.css` resizes it for the
  64px CodKid bar with an attribute selector instead of editing upstream CSS.
- **Input help** wraps `showEditor_` of plain `FieldNumber` / `FieldTextInput` on touch only, and only
  after `enableInputHelp()` (student app). ⌫ removes one character; a quick value replaces the number.
- **Browser tests, WebKit offline**: Playwright's WebKit offline mode also blocks reading Blobs, which a
  real offline iPad can do, so on WebKit the tests cut the mock API's network instead
  (`codkidMockServer.setNetworkDown`). Chromium uses the browser's offline mode.

Final upstream changes: `webpack.config.js` (+9), `components/gui/gui.jsx` (+8/−2),
`containers/blocks.jsx` (+4), `package.json` of scratch-gui (+1 `jsqr`), root `package.json`
(+1 script, +1 dev dependency).
