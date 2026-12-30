# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React, Vite, TypeScript (strict), Tailwind. Firebase Auth (Google), Firestore and Hosting on the free Spark plan: no Cloud Functions, no Storage.

## Users

People setting goals for the coming year, mostly on a phone, often in late December or the first week of January. They come back through the year to mark goals done, usually a few times a month.

## Product Purpose

People write their own goals for the year into a bingo card. A resolution feels over after one failure; a bingo card has many ways to win, so being one box from a line in November is still a reason to act. Success is a person still opening their card late in the year.

## Positioning

The card is the product: no feed, no streaks, no suggestions. Every goal is the user's own. Lines are counted from the boxes, so any row, column or diagonal is a win.

## Capabilities and Constraints

- Sizes 3x3, 4x4, 5x5. Odd sizes can have a free centre that counts as done.
- Goals are one-tap or counters with a target. No predefined goals, suggestions, categories or templates.
- A card is edited, then locked with "Start my year". After locking: 3 swaps in total, each replacing one unfinished goal.
- One card per person per year; past cards stay viewable.
- Works without an account (localStorage). Google sign-in syncs across devices.
- Sharing is view-only, off by default, needs sign-in; hidden goals are never sent to viewers.

## Brand Commitments

- Name is a placeholder, kept in one constant (`APP_NAME`).
- Warm beige ground, dark brown text, terracotta for finished boxes, muted sage for one box away.
- Feels like a well-printed paper object through type, proportion and spacing; no fake paper texture.
- Copy is short, plain and specific. No guilt about missed goals.

## Product Principles

1. The editable grid is the first thing a visitor sees.
2. Every win is counted, never stored, so it can't drift from the boxes.
3. Encourage the next box; never punish a missed one.
4. Private until the user chooses otherwise.

## Accessibility & Inclusion

WCAG 2.2 AA contrast, full keyboard use, visible focus, labelled boxes, state never shown by colour alone, prefers-reduced-motion respected, usable at 360px wide.
