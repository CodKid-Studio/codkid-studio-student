# Decisions of the student app (sprint until 30 Dec 2026)

Choices made while building, when the spec and the API contract did not answer.
Each one is the simplest option that fits the demo flow. The user can change any of them.

| # | Question | Decision | Why |
|---|---|---|---|
| ST-01 | Where is the API? | `CODKID_API_URL` at build time, or port 3000 of the page's host. The page URL can not change it. | Works locally and in the preview without setup. A crafted link can not collect pictures. |
| ST-02 | Which school, without a link? | The school code of the last `?tenant=` link is remembered on the device. Without one: "Scan your login card." | The app can be opened from the home screen. Class and student are never stored. |
| ST-03 | Which language, until the API sends it? | Always English, whatever the iPad is set to. | The steps name the blocks, so both must be in one language. |
| ST-04 | What happens to the work in `play` mode or in a friend's game? | It is kept in memory and put back afterwards. | One VM per editor. The work never changes. |
| ST-05 | How are arrow-key games played on an iPad? | Buttons on the screen for the keys that the project uses. | Classroom iPads have no keyboard. |
| ST-06 | How often is the work saved? | 3 seconds after a change, at most every 20 seconds, and on every phase change. | The API allows 120 saves a minute for one address: 30 iPads x 4. |
| ST-07 | Can a save reach the wrong material? | The app checks the running material before every save. | The save endpoint takes no material id. |
| ST-08 | Which words can a title have? | Two lists of 8 words in the app. | The word lists of M-09 are not in the API yet. |
| ST-09 | Which sprites, backdrops and sounds can be added? | Cordy, a white backdrop and one sound. | The library API (S-14, M-10) does not exist yet. |
| ST-10 | Can a quiz answer be changed? | Wrong answers can be tried again. A right answer ends the question. | The API replaces the old answer. Not in use now, see ST-21. |
| ST-11 | Is the upstream menu bar shown? | Only to WebDriver, for the upstream integration tests. Students get the CodKid bar. | It has the upstream logo and menus that students do not need. |
| ST-12 | How do seat students log in? | Like any student: the API's first name is "Seat 1" to "Seat 10". The app sorts by number. | No special case, so personal accounts work the same way later. |
| ST-13 | What is put on Cloudflare Pages? | Only the student app page, built by `codkid/build-pages.sh`. | The full upstream build has files that are too big, and pages with upstream names. |
| ST-14 | Which images does the picture login use? | 16 own drawings in Cordy's style, `codkid-assets/login-pictures/<id>.svg`. The ids do not change. | Emoji look different on every device. Old login cards keep working. |
| ST-15 | Which fonts do we use? | Fredoka for titles, Quicksand for text (both SIL OFL 1.1), in `codkid-assets/fonts/`. | Close to the worksheets, free to embed. Set once in `src/codkid/brand/theme.css`. |
| ST-16 | What stays as upstream in the restyle? | Block colours, block text and the editor's own panels; they get only the teal frame. | Colours are part of reading code. Small upstream changes. |
| ST-17 | What does the teacher see of a student's screen (O-18)? | A 480x360 JPEG of the stage (about 10 KB) and the step number, every 10 seconds. Nothing is sent before the lesson is open, or when the app is not on screen. | "Latest only; nothing else from the device." |
| ST-18 | What can a teacher do in the `#view=` page (O-18)? | Look, run the game and even move blocks, but nothing is saved or sent. A reload shows the login: open the link again. | The token is taken out of the address and is not stored. |
| ST-19 | How does a child play "Paint the Grid" (M-14)? | `be-a-computer`: tap the cells, then Check. The other modes: tap commands, then Run; the pen shows each step. Wrong tries are free. | Like the paper worksheet, and a finger is enough. |
| ST-20 | Where do mini-game results go? | Nowhere: the score is only on the child's screen. | The API has no place for them; the teacher sees the winner in the room. |
| ST-21 | What is on the iPad in Understand? | The lock screen: "Look at the big screen." The quiz component stays in the code, unused. | The class answers together on the projector (user, 28 Dec). |
| ST-22 | When is the step sent to the teacher (O-12)? | On every change of the step, once after the login, after a lost connection, and when the lesson is started again. A failed report is tried again after 2 to 15 seconds. | The teacher sees the real step. |
| ST-23 | Which step is open after a new login? | The step the API knows (`stepIndex`, contract 1.5.0). | Else the first report would set the child back to step 1. |

## Known gaps

- Upstream's default project art (the cat) and libraries' names are still inside the built files,
  because the upstream integration tests use them. Students never see them.
- Work that can not be saved (offline) stays in the open page only. A reload loses it.
