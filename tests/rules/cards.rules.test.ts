import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc } from 'firebase/firestore'
import { createCard, lock, updateBox, type Card } from '../../src/lib/card.ts'
import { toDoc } from '../../src/lib/cardDoc.ts'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-year-bingo',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
afterAll(() => env.cleanup())
beforeEach(() => env.clearFirestore())

function filled(size: 3 | 4 | 5 = 3): Card {
  let card = createCard(2027, size, size !== 4)
  card.boxes.forEach((_, i) => {
    card = updateBox(card, i, { text: `Goal ${i}` })
  })
  return card
}

const asAlice = () => env.authenticatedContext('alice').firestore()
const asBob = () => env.authenticatedContext('bob').firestore()
const asNobody = () => env.unauthenticatedContext().firestore()
const alicePath = (db: ReturnType<typeof asAlice>, year = '2027') => doc(db, 'users', 'alice', 'cards', year)

/** Write a card (or a deliberately broken one) in the stored format. */
const put = (db: ReturnType<typeof asAlice>, card: unknown, year = '2027') => setDoc(alicePath(db, year), toDoc(card as Card))

async function seed(card: Card) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'users', 'alice', 'cards', String(card.year)), toDoc(card))
  })
}

describe('owner access', () => {
  it('lets a user create, read, list and delete their own card', async () => {
    const db = asAlice()
    await assertSucceeds(put(db, filled()))
    await assertSucceeds(getDoc(alicePath(db)))
    await assertSucceeds(getDocs(collection(db, 'users', 'alice', 'cards')))
    await assertSucceeds(deleteDoc(alicePath(db)))
  })

  it('stops other users and visitors from reading or writing', async () => {
    await seed(filled())
    await assertFails(getDoc(alicePath(asBob())))
    await assertFails(getDocs(collection(asBob(), 'users', 'alice', 'cards')))
    await assertFails(put(asBob(), filled()))
    await assertFails(deleteDoc(alicePath(asBob())))
    await assertFails(getDoc(alicePath(asNobody())))
    await assertFails(put(asNobody(), filled()))
  })

  it('denies paths outside a user’s cards', async () => {
    await assertFails(setDoc(doc(asAlice(), 'users', 'alice'), { a: 1 }))
    await assertFails(getDocs(collection(asAlice(), 'users')))
  })
})

describe('validation', () => {
  it('accepts every size', async () => {
    for (const size of [3, 4, 5] as const) {
      await assertSucceeds(put(asAlice(), filled(size)))
    }
  })

  it('rejects a year that does not match the document id', async () => {
    await assertFails(put(asAlice(), filled(), '2026'))
  })

  it('rejects bad sizes and box counts', async () => {
    const card = filled()
    await assertFails(put(asAlice(), { ...card, size: 6 }))
    await assertFails(put(asAlice(), { ...card, boxes: card.boxes.slice(1) }))
    await assertFails(put(asAlice(), { ...card, size: 4 }))
  })

  it('rejects goals over 140 characters and wrong types', async () => {
    const card = filled()
    const long = { ...card, boxes: card.boxes.map((b, i) => (i === 0 ? { ...b, text: 'x'.repeat(141) } : b)) }
    await assertFails(put(asAlice(), long))
    const wrongType = { ...card, boxes: card.boxes.map((b, i) => (i === 0 ? { ...b, target: '12' } : b)) }
    await assertFails(put(asAlice(), wrongType))
    await assertFails(setDoc(alicePath(asAlice()), { ...toDoc(card), note: 'x' }))
    await assertFails(setDoc(alicePath(asAlice()), { ...toDoc(card), kinds: toDoc(card).kinds.map((k, i) => (i === 3 ? 'weekly' : k)) }))
    await assertFails(setDoc(alicePath(asAlice()), { ...toDoc(card), hidden: toDoc(card).hidden.map((h, i) => (i === 3 ? 'no' : h)) }))
    await assertFails(setDoc(alicePath(asAlice()), { ...toDoc(card), texts: toDoc(card).texts.map((t, i) => (i === 5 ? 42 : t)) }))
    await assertFails(put(asAlice(), { ...card, owner: 'bob' }))
  })

  it('rejects counter progress beyond its target', async () => {
    const card = lock(filled())
    const over = { ...card, boxes: card.boxes.map((b, i) => (i === 0 ? { ...b, kind: 'count', target: 10, progress: 11 } : b)) }
    await assertFails(put(asAlice(), over))
  })

  it('rejects swaps on a draft and more than 3 swaps', async () => {
    await assertFails(put(asAlice(), { ...filled(), swapsUsed: 1 }))
    await assertFails(put(asAlice(), { ...lock(filled()), swapsUsed: 4 }))
  })
})

describe('after locking', () => {
  it('allows progress and swaps going up', async () => {
    const card = lock(filled())
    await seed(card)
    const marked = { ...card, boxes: card.boxes.map((b, i) => (i === 0 ? { ...b, progress: 1 } : b)), swapsUsed: 2 }
    await assertSucceeds(put(asAlice(), marked))
  })

  it('does not allow size, free centre or lock state to change', async () => {
    const card = lock(filled(3))
    await seed(card)
    const bigger = lock(filled(5))
    await assertFails(put(asAlice(), { ...bigger, lockedAt: card.lockedAt }))
    await assertFails(put(asAlice(), { ...card, status: 'draft', lockedAt: null }))
    const noFree = { ...card, freeCentre: false, boxes: card.boxes.map((b) => ({ ...b, free: false })) }
    await assertFails(put(asAlice(), noFree))
  })

  it('does not allow swapsUsed to decrease', async () => {
    const card = { ...lock(filled()), swapsUsed: 2 }
    await seed(card)
    await assertFails(put(asAlice(), { ...card, swapsUsed: 1 }))
    await assertSucceeds(put(asAlice(), { ...card, swapsUsed: 3 }))
    await assertFails(put(asAlice(), { ...card, swapsUsed: 4 }))
  })

  it('lets the owner delete a locked card and start again', async () => {
    await seed(lock(filled()))
    await assertSucceeds(deleteDoc(alicePath(asAlice())))
    await assertSucceeds(put(asAlice(), filled(5)))
  })
})

describe('number checks', () => {
  it('rejects targets and progress out of range or of the wrong type on any box', async () => {
    const d = toDoc(filled(5))
    const at = (list: unknown[], i: number, v: unknown) => list.map((x, k) => (k === i ? v : x))
    for (const bad of [1000, 1, 2.5, '12', true, -1]) {
      await assertFails(setDoc(alicePath(asAlice()), { ...d, targets: at(d.targets, 20, bad) }))
    }
    for (const bad of [-1, 1.5, '0', 1000]) {
      await assertFails(setDoc(alicePath(asAlice()), { ...d, progress: at(d.progress, 17, bad) }))
    }
    await assertFails(setDoc(alicePath(asAlice()), { ...d, ids: at(d.ids, 3, 7) }))
    await assertSucceeds(setDoc(alicePath(asAlice()), { ...d, targets: at(d.targets, 20, 999) }))
  })
})
