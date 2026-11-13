# Requests to the platform API (student contract)

The student app follows `docs/contracts/student-api.yaml` (v1.0.0) and does not change it.
This file lists what the student app needs but the contract does not give yet.
Until each item is in the contract, the student app uses the workaround shown, and the mock API
(`packages/scratch-gui/src/codkid/api/mock/`) implements the proposed shape so it can be tested.

Status: **open** = not in the contract yet.

## R-1 Picture set for the login grid — open (blocking design)

- **Need:** the contract has 16 picture ids. The approved design shows 9 pictures in a 3×3 grid
  (crab, star, shell, fish, sun, boat, apple, rocket, heart). Only 5 of them exist in the contract
  (star, fish, sun, apple, rocket). A key may use any of the 16 ids, so a 9-picture grid could make
  some keys impossible to enter.
- **Student app now:** shows all 16 contract ids in a 4×4 grid, with our own SVGs in the prototype's style.
- **Option for the platform:** limit keys to a 9-id set and say so in the contract
  (e.g. `PictureId` enum with 9 values), then the app goes back to the 3×3 design.

## R-2 Material id on auto-save — open (data safety)

- **Need:** `PUT /student/projects/current` saves to "the lesson started in the class" *at upload time*.
  An offline copy made in lesson A can be uploaded after the teacher started lesson B, and would be saved
  as lesson B's work.
- **Proposed shape:** optional multipart field `materialId` (uuid). If it does not match the started lesson,
  answer `409 { "error": { "code": "lesson_changed" } }` and do not save.
- **Student app now:** keeps the copy on the iPad and does not upload it when the lesson's
  `material.id` is different from the copy's material id.

## R-3 Step position with the save — open

- **Need:** S-06 "step position is saved with the work". The `.sb3` format has no place for it.
- **Proposed shape:** optional multipart field `step` (integer ≥ 0) on `PUT /student/projects/current`,
  returned as `latestSave.step` in `GET /student/lesson`.
- **Student app now:** stores the step on the iPad (localStorage, per student + material).
  On another iPad the student starts at step 1.

## R-4 List of auto-saves ("My saves") — open

- **Need:** the My saves modal lists auto-save history (read only for UAT1).
- **Proposed shape:** `GET /student/projects/current/saves` (studentToken) →
  `{ "saves": [{ "saveId": uuid, "savedAt": date-time, "kind": "auto" | "step", "step": int | null }] }`,
  newest first, max 50.
- **Student app now:** if the endpoint answers 404, the modal lists the saves made on this iPad in this session.

## R-5 Word list for the word picker — open (nice to have)

- **Need:** S-05 word picker uses "the material/system word list".
- **Proposed shape:** optional `material.words: string[]` (max 40, each ≤ 20 chars) in `GET /student/lesson`.
- **Student app now:** uses a built-in default list.

## R-6 Logout — open (nice to have)

- **Need:** a way to end a session on a shared iPad. The token is a stateless JWT (4 h).
- **Proposed shape:** `POST /student/logout` (studentToken) → 204. Optional for the app.
- **Student app now:** drops the token from memory and `sessionStorage`.

## R-7 CORS for iPad testing and production — open (blocking iPad test against the real API)

- **Found:** the local API answers CORS only for `Origin: http://localhost:8601`.
  An iPad on the same Wi-Fi opens the app at `http://<mac-ip>:8601`, which gets no
  `Access-Control-Allow-Origin` header, so the browser blocks every call.
- **Fix needed on the platform side:** make the allowed origins configurable
  (e.g. env `STUDENT_APP_ORIGINS=http://localhost:8601,http://192.168.x.x:8601,https://student.example`)
  and allow `authorization, content-type` headers and `GET, POST, PUT` methods for them.
- **Student app now:** no workaround in the app. On the iPad, use the mock API (`?codkidMock=1`)
  until the platform allows the origin.

## R-8 QR login card — follows the contract (decided 2026-11-14)

- The card's QR opens the student app with `?tenant=<code>&class=<classId>&student=<studentId>`
  (iPad Camera app, or **Scan card** inside the app). The app remembers the tenant for this iPad,
  pre-selects the class and the name, and the child taps the 3 pictures. No other sign-in method.
- Note: in-app scanning needs the camera, which browsers allow only on HTTPS (or localhost).
  Production must be served over HTTPS.
