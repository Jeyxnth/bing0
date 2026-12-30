import { describe, expect, it } from 'vitest'
import { createCard, lock, updateBox } from './card'
import { fromDoc, toDoc } from './cardDoc'

describe('cardDoc', () => {
  it('round-trips a card through the stored format', () => {
    let card = createCard(2027, 5, true)
    card = updateBox(card, 0, { text: 'Read 12 books', kind: 'count', target: 12 })
    card.boxes.forEach((_, i) => {
      if (i > 0) card = updateBox(card, i, { text: `Goal ${i}` })
    })
    card = lock(card)
    const doc = toDoc(card)
    expect(doc.texts).toHaveLength(25)
    expect(doc.kinds[0]).toBe('count')
    expect(fromDoc(JSON.parse(JSON.stringify(doc)))).toEqual(card)
  })

  it('rejects lists of the wrong length and bad values', () => {
    const doc = toDoc(createCard(2027, 3, true))
    expect(fromDoc({ ...doc, texts: doc.texts.slice(1) })).toBeNull()
    expect(fromDoc({ ...doc, kinds: doc.kinds.map(() => 'weekly') })).toBeNull()
    expect(fromDoc(null)).toBeNull()
  })
})
