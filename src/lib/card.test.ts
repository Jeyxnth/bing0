import { describe, expect, it } from 'vitest'
import {
  canLock,
  canSwap,
  createCard,
  emptyCount,
  isDone,
  layout,
  lock,
  setProgress,
  shuffle,
  swap,
  swapsLeft,
  toggle,
  updateBox,
  type Card,
} from './card'
import { parseCard } from './storage'
import { defaultYear, selectableYears } from './year'

function filled(size: 3 | 4 | 5 = 3, free = true): Card {
  let card = createCard(2027, size, free)
  card.boxes.forEach((_, i) => {
    card = updateBox(card, i, { text: `Goal ${i}` })
  })
  return card
}

describe('createCard', () => {
  it('puts a done free box in the centre of odd sizes', () => {
    const card = createCard(2027, 5, true)
    expect(card.boxes[12]!.free).toBe(true)
    expect(isDone(card.boxes[12]!)).toBe(true)
    expect(emptyCount(card)).toBe(24)
  })
  it('never has a free box on 4x4', () => {
    const card = createCard(2027, 4, true)
    expect(card.freeCentre).toBe(false)
    expect(card.boxes.some((b) => b.free)).toBe(false)
  })
})

describe('layout', () => {
  it('keeps goals in order when growing', () => {
    const { card, lost } = layout(filled(3, false), 5, false)
    expect(lost).toEqual([])
    expect(card.boxes.slice(0, 9).map((b) => b.text)).toEqual(Array.from({ length: 9 }, (_, i) => `Goal ${i}`))
    expect(emptyCount(card)).toBe(16)
  })
  it('reports goals that would be removed when shrinking', () => {
    const { lost } = layout(filled(5, false), 3, false)
    expect(lost).toHaveLength(16)
  })
  it('reports nothing lost when shrinking a card with few goals', () => {
    let card = createCard(2027, 5, false)
    card = updateBox(card, 20, { text: 'Late goal' })
    const out = layout(card, 3, false)
    expect(out.lost).toEqual([])
    expect(out.card.boxes[0]!.text).toBe('Late goal')
  })
  it('skips the centre when adding a free box', () => {
    const { card, lost } = layout(filled(3, false), 3, true)
    expect(card.boxes[4]!.free).toBe(true)
    expect(lost.map((b) => b.text)).toEqual(['Goal 8'])
  })
})

describe('shuffle', () => {
  it('keeps the free centre in place and keeps every goal', () => {
    const card = filled(5)
    let seed = 1
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    const out = shuffle(card, random)
    expect(out.boxes[12]!.free).toBe(true)
    expect(out.boxes.map((b) => b.text).sort()).toEqual(card.boxes.map((b) => b.text).sort())
    expect(out.boxes.map((b) => b.text)).not.toEqual(card.boxes.map((b) => b.text))
  })
  it('does nothing after locking', () => {
    const card = lock(filled())
    expect(shuffle(card)).toBe(card)
  })
})

describe('lock', () => {
  it('needs every box filled', () => {
    const card = createCard(2027, 3, true)
    expect(canLock(card)).toBe(false)
    expect(lock(card).status).toBe('draft')
    expect(lock(filled()).status).toBe('locked')
  })
  it('stops goal edits after locking', () => {
    const card = lock(filled())
    expect(updateBox(card, 0, { text: 'Changed' }).boxes[0]!.text).toBe('Goal 0')
  })
})

describe('marking goals', () => {
  it('toggles a one-tap goal on and off', () => {
    let card = lock(filled())
    card = toggle(card, 0)
    expect(isDone(card.boxes[0]!)).toBe(true)
    card = toggle(card, 0)
    expect(isDone(card.boxes[0]!)).toBe(false)
  })
  it('completes a counter at its target and un-completes below it', () => {
    let card = filled()
    card = updateBox(card, 0, { kind: 'count', target: 12 })
    card = lock(card)
    card = setProgress(card, 0, 11)
    expect(isDone(card.boxes[0]!)).toBe(false)
    card = setProgress(card, 0, 12)
    expect(isDone(card.boxes[0]!)).toBe(true)
    card = setProgress(card, 0, 40)
    expect(card.boxes[0]!.progress).toBe(12)
    card = setProgress(card, 0, 11)
    expect(isDone(card.boxes[0]!)).toBe(false)
  })
  it('ignores marks on a draft card and on the free box', () => {
    const draft = filled()
    expect(toggle(draft, 0)).toBe(draft)
    const locked = lock(filled())
    expect(toggle(locked, 4)).toBe(locked)
  })
})

describe('swaps', () => {
  it('allows three swaps on unfinished boxes only', () => {
    let card = lock(filled())
    card = toggle(card, 0)
    expect(canSwap(card, 0)).toBe(false)
    expect(canSwap(card, 4)).toBe(false)
    for (const i of [1, 2, 3]) card = swap(card, i, { text: `New ${i}`, kind: 'once', target: 10 })
    expect(card.swapsUsed).toBe(3)
    expect(swapsLeft(card)).toBe(0)
    expect(swap(card, 5, { text: 'Too many', kind: 'once', target: 10 })).toBe(card)
    expect(card.boxes[1]!.text).toBe('New 1')
  })
  it('rejects an empty replacement', () => {
    const card = lock(filled())
    expect(swap(card, 1, { text: '  ', kind: 'once', target: 10 })).toBe(card)
  })
})

describe('parseCard', () => {
  it('round-trips a card', () => {
    const card = lock(filled(5))
    expect(parseCard(JSON.parse(JSON.stringify(card)))).toEqual(card)
  })
  it('rejects malformed data', () => {
    const card = filled(3)
    expect(parseCard({ ...card, size: 6 })).toBeNull()
    expect(parseCard({ ...card, swapsUsed: 4 })).toBeNull()
    expect(parseCard({ ...card, boxes: card.boxes.slice(1) })).toBeNull()
    expect(parseCard({ ...card, boxes: card.boxes.map((b, i) => (i === 0 ? { ...b, text: 'x'.repeat(500) } : b)) })).toBeNull()
    expect(parseCard('nope')).toBeNull()
  })
})

describe('year', () => {
  it('defaults to next year from October', () => {
    expect(defaultYear(new Date(2026, 8, 30))).toBe(2026)
    expect(defaultYear(new Date(2026, 9, 1))).toBe(2027)
    expect(defaultYear(new Date(2026, 11, 30))).toBe(2027)
    expect(selectableYears(new Date(2026, 11, 30))).toEqual([2026, 2027])
  })
})
