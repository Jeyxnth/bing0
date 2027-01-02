import { describe, expect, it } from 'vitest'
import { createCard, lock, setHidden, setProgress, toggle, updateBox } from './card'
import { fromPublic, isShareId, newShareId, toPublic } from './share'

function lockedCard() {
  let card = createCard(2027, 3, true)
  card.boxes.forEach((_, i) => {
    if (i !== 4) card = updateBox(card, i, { text: `Goal ${i}` })
  })
  card = updateBox(card, 0, { text: 'Private goal', kind: 'count', target: 12 })
  return lock(card)
}

describe('share', () => {
  it('makes long, URL-safe share IDs', () => {
    const a = newShareId()
    expect(a).toHaveLength(43)
    expect(isShareId(a)).toBe(true)
    expect(newShareId()).not.toBe(a)
    expect(isShareId('short')).toBe(false)
    expect(isShareId('a'.repeat(40) + '/..')).toBe(false)
  })

  it('never puts hidden text, kind or counts in the public copy', () => {
    let card = setProgress(lockedCard(), 0, 7)
    card = setHidden(card, 0, true)
    const pub = toPublic(card, 'alice')
    const json = JSON.stringify(pub)
    expect(json).not.toContain('Private goal')
    expect(pub.texts).not.toHaveProperty('0')
    expect(pub.hiddenBoxes).toEqual(['0'])
    expect(pub.kinds[0]).toBe('once')
    expect(pub.progress[0]).toBe(0)
    expect(pub.targets[0]).toBe(2)
    expect(json).not.toContain('"shareId"')
    expect(json).not.toContain('"ids"')
  })

  it('keeps whether a hidden goal is done, so lines still count', () => {
    let card = toggle(lockedCard(), 1)
    card = setHidden(card, 1, true)
    const view = fromPublic(toPublic(card, 'alice'))!
    expect(view.boxes[1]!.progress).toBe(1)
    expect(view.boxes[1]!.text).toBe('')
    expect(view.boxes[2]!.text).toBe('Goal 2')
    expect(view.boxes[4]!.free).toBe(true)
  })

  it('rejects malformed public copies', () => {
    const pub = toPublic(lockedCard(), 'alice')
    expect(fromPublic({ ...pub, kinds: pub.kinds.slice(1) })).toBeNull()
    expect(fromPublic({ ...pub, size: 7 })).toBeNull()
    expect(fromPublic('nope')).toBeNull()
  })

  it('setHidden works on locked cards and ignores the free box', () => {
    const card = lockedCard()
    expect(setHidden(card, 3, true).boxes[3]!.hidden).toBe(true)
    expect(setHidden(card, 4, true)).toBe(card)
  })
})
