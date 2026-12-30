## 2026-12-30 · Archivo is the only typeface, using its width axis
- Decided by: the designer approved the direction
- Why: narrow width (78) fits goal text into 5x5 boxes at 360px; wide width (125, weight 800) carries the year as the card's title
- Rejected: Cormorant and Crimson Pro (suggested by the ui-ux-pro-max search; on impeccable's overused list); Inter (banned by the brief)
- Rests on: brief, frontend-design, impeccable new-work.md

## 2026-12-30 · Finished boxes are terracotta with a ticket-punch hole
- Decided by: the designer approved the direction
- Why: the hole is a shape cue, so done never depends on colour alone; the punch reads as a printed paper object
- Rejected: a dauber disc (cream text could not sit on a circle inside a square at 65px)
- Rests on: brief (state never shown by colour alone)

## 2026-12-30 · The punch hole sits bottom-left
- Decided by: Claude, default
- Why: top-right and top-left both collided with goal text or shifted it when a box was finished
- Rejected: indenting the first line around the hole (text moved on completion)
- Rests on: 360px screenshots

## 2026-12-30 · Goals are edited in a panel beside the grid, not inside the boxes
- Decided by: Claude, default
- Why: a 65px box is too small to type into; the panel keeps the full text visible while the box fills in live, and Enter moves to the next box
- Rejected: inline editing in each box; a modal sheet per box (interrupts fast entry)
- Rests on: brief (Enter moves to the next box), impeccable craft-floor (no modals without need)

## 2026-12-30 · Opened boxes use a panel, not a sheet
- Decided by: Claude, default
- Why: a one-tap goal toggles on tap and the panel shows its full text with Undo; the grid stays visible so the change can be seen
- Rejected: the bottom sheet and dialog in the approved motion plan; they would hide the card at the moment it changes
- Rests on: brief (tapping a one-tap goal marks it done; full text shows when opened)

## 2026-12-30 · Several one-box-away lines are shown one at a time with a Next button
- Decided by: Claude, default
- Why: text that changes by itself while being read fails WCAG 2.2.2
- Rejected: automatic rotation
- Rests on: brief, emil-design-eng, WCAG 2.2

## 2026-12-30 · Ethical stance
- Decided by: Claude, default
- Why: the product's job is encouragement, and the brief rules out guilt
- Rejected: streaks, reminders and notifications, completion percentages, any copy about missed goals
- Rests on: intent anti-pattern catalog (streak manipulation, artificial incompleteness, nagging)

## Firestore stores a card as one list per box field

Security rules stop at 1000 evaluated expressions per request. Checking 25 box objects field by field went over that on a 5x5 card. In Firestore a card is stored as parallel lists (`texts`, `kinds`, `targets`, `progress`, `free`, `hidden`, `ids`), so kinds and flags are checked in one expression per list. `src/lib/cardDoc.ts` converts between that layout and the `Card` the app uses, and nothing else sees it. localStorage keeps the plain `Card` shape.
