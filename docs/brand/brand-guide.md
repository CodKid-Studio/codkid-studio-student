# CodKid brand guide (student app)

The student app must look like **CodKid**, not like Scratch. Use this guide for every screen.
The style below is taken from the CodKid lesson cards (kept outside this repository).

## Name and logo

- Product name in the UI: **CodKid Studio**. Never "Scratch" (see TRADEMARK and the spec, section 6).
- Wordmark: "CodKid" in a bold rounded sans-serif. "Cod" and "id" in ink colour, the "K" in teal.
  Until a logo file exists, render the wordmark as text with these colours. Do not draw a new logo.

## Character

- **Cordy** is the main character: `codkid-assets/characters/cordy.svg` (the company's own art,
  all rights reserved — see `codkid-assets/README.md`). Show "(c) CodKid" in the app's about/credits.
- Use Cordy where upstream shows Scratch Cat: the default sprite of a new project, empty states,
  loading, the login screen, the "well done" moment of the step guide.
- Other illustrations must match Cordy's style (flat shapes, dark outline, the palette below).
- Do not change Cordy's shapes. Scaling and placing are fine.

## Colours

| Token | Hex | Use |
|---|---|---|
| `--codkid-teal` | `#0097B2` | Frame and app bar, primary buttons, selected state, the "K" |
| `--codkid-teal-dark` | `#3695AA` | Hover/pressed, borders on teal |
| `--codkid-teal-light` | `#B3E5EF` | Soft backgrounds, highlights (round icon badges in the reference use a light blue disc) |
| `--codkid-ink` | `#242323` | Text and outlines |
| `--codkid-paper` | `#FFFFFF` | Cards and panels |
| `--codkid-brown` | `#7C574C` | Accent (Cordy's hair), rarely |
| `--codkid-skin` | `#E5AF91` | Accent (Cordy's face), rarely |

Block colours stay the same as upstream (category colours are part of how children read code).
Check text contrast (WCAG AA) for every pair you use.

## Layout style (from the lesson card)

- A teal frame around the whole app; white rounded cards inside it (radius about 12px).
- Small badge for ids, e.g. `##001` in a white box with a 2px teal border and rounded corners.
- Big bold title, then short sentences. One instruction per line.
- Round light-blue icon disc for the main action (the green flag on the card).
- Plenty of white space. No gradients, no shadows heavier than a soft 0 2px 4px.

## Type

- Titles: a bold geometric/rounded sans-serif (the reference uses "Now Bold").
- Body for children: a clear, rounded, school-style font (the reference uses "KG Primary Penmanship").
- **Check the font licences before bundling them.** Until a licence is confirmed, use free fonts with
  a similar feel that allow web embedding (e.g. Google Fonts under the SIL Open Font License) and
  keep the font choice in one CSS variable so it can be swapped.
- In use now: **Fredoka** (titles) and **Quicksand** (text), both SIL OFL 1.1, set in
  `packages/scratch-gui/src/codkid/brand/theme.css`.

## Worksheet style

The student screens look like the CodKid worksheets:

- One big bold title, centred at the top. Headings inside a page start with a black square (`SectionTitle`).
- Buttons are white tiles with a thin ink border. The main action is light teal.
- Icons are thick black shapes or small drawings in Cordy's style (`Icon`). No emoji.
- The wordmark is at the bottom right of a page.

## Language

- Student-facing text comes from the language the operator sets for the class (see the spec,
  "言語と生徒向け文言"). Do not add a language switch for students.
