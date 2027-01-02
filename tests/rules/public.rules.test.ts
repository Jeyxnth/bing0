import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, writeBatch, type Firestore } from 'firebase/firestore'
import { createCard, lock, setHidden, updateBox, type Card } from '../../src/lib/card.ts'
import { toDoc } from '../../src/lib/cardDoc.ts'
import { newShareId, toPublic } from '../../src/lib/share.ts'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-year-bingo',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})
afterAll(() => env.cleanup())
beforeEach(() => env.clearFirestore())

function shared(size: 3 | 4 | 5 = 5, year = 2027): Card {
  let card = createCard(year, size, size !== 4)
  card.boxes.forEach((_, i) => {
    card = updateBox(card, i, { text: `Goal ${i} ${'x'.repeat(120)}` })
  })
  return { ...lock(card), shareId: newShareId() }
}

const as = (uid: string) => env.authenticatedContext(uid).firestore() as unknown as Firestore
const asNobody = () => env.unauthenticatedContext().firestore() as unknown as Firestore
const priv = (db: Firestore, uid: string, card: Card) => doc(db, 'users', uid, 'cards', String(card.year))
const pub = (db: Firestore, id: string) => doc(db, 'publicCards', id)

/** The app's own write: the card and its public copy together. */
function share(db: Firestore, uid: string, card: Card, copy: object = toPublic(card, uid)) {
  const b = writeBatch(db)
  b.set(priv(db, uid, card), toDoc(card))
  b.set(pub(db, card.shareId!), copy)
  return b.commit()
}

async function seedShared(card: Card) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore
    await setDoc(priv(db, 'alice', card), toDoc(card))
    await setDoc(pub(db, card.shareId!), toPublic(card, 'alice'))
  })
}

describe('public cards', () => {
  it('lets the owner share a card of any size, within the rules limit', async () => {
    for (const size of [3, 4, 5] as const) await assertSucceeds(share(as('alice'), 'alice', shared(size, 2024 + size)))
  })

  it('lets anyone with the ID fetch it, signed in or not', async () => {
    const card = shared()
    await seedShared(card)
    await assertSucceeds(getDoc(pub(asNobody(), card.shareId!)))
    await assertSucceeds(getDoc(pub(as('bob'), card.shareId!)))
  })

  it('never lets anyone list public cards', async () => {
    await seedShared(shared())
    await assertFails(getDocs(collection(asNobody(), 'publicCards')))
    await assertFails(getDocs(collection(as('alice'), 'publicCards')))
  })

  it('refuses a copy whose card does not point at it', async () => {
    const card = shared()
    await assertFails(setDoc(pub(as('alice'), card.shareId!), toPublic(card, 'alice')))
    const db = as('alice')
    const unlinked = writeBatch(db)
    unlinked.set(priv(db, 'alice', card), toDoc({ ...card, shareId: null }))
    unlinked.set(pub(db, card.shareId!), toPublic(card, 'alice'))
    await assertFails(unlinked.commit())
  })

  it('refuses a copy written in someone else\u2019s name', async () => {
    const card = shared()
    await assertFails(share(as('bob'), 'bob', card, toPublic(card, 'alice')))
    await assertFails(setDoc(pub(asNobody(), card.shareId!), toPublic(card, 'alice')))
  })

  it('refuses a hidden goal that still has its text', async () => {
    const card = setHidden(shared(), 2, true)
    const leaky = toPublic(card, 'alice')
    leaky.texts['2'] = 'Secret goal'
    await assertFails(share(as('alice'), 'alice', card, leaky))
    await assertSucceeds(share(as('alice'), 'alice', card))
  })

  it('refuses bad shapes and short IDs', async () => {
    const card = shared(3)
    const copy = toPublic(card, 'alice')
    await assertFails(share(as('alice'), 'alice', card, { ...copy, email: 'a@b.c' }))
    const { ['1']: _dropped, ...fewer } = copy.texts
    await assertFails(share(as('alice'), 'alice', card, { ...copy, texts: fewer }))
    await assertFails(share(as('alice'), 'alice', card, { ...copy, texts: { ...copy.texts, '1': 'x'.repeat(141) } }))
    await assertFails(share(as('alice'), 'alice', card, { ...copy, texts: { ...copy.texts, '9': 'extra' } }))
    await assertFails(share(as('alice'), 'alice', card, { ...copy, hiddenBoxes: ['1'] }))
    const short = { ...card, shareId: 'x'.repeat(31) }
    await assertFails(share(as('alice'), 'alice', short))
  })

  it('lets only the owner update or delete it', async () => {
    const card = shared()
    await seedShared(card)
    await assertFails(setDoc(pub(as('bob'), card.shareId!), toPublic(card, 'bob')))
    await assertFails(deleteDoc(pub(as('bob'), card.shareId!)))
    await assertFails(deleteDoc(pub(asNobody(), card.shareId!)))
    await assertSucceeds(share(as('alice'), 'alice', setHidden(card, 0, true)))
    await assertSucceeds(deleteDoc(pub(as('alice'), card.shareId!)))
  })

  it('turning sharing off makes the link stop working', async () => {
    const card = shared()
    await seedShared(card)
    const db = as('alice')
    const b = writeBatch(db)
    b.set(priv(db, 'alice', card), toDoc({ ...card, shareId: null }))
    b.delete(pub(db, card.shareId!))
    await assertSucceeds(b.commit())
    const snap = await getDoc(pub(asNobody(), card.shareId!))
    if (snap.exists()) throw new Error('public copy still there')
  })

  it('allows deleting a copy that is already gone', async () => {
    await assertSucceeds(deleteDoc(pub(as('alice'), newShareId())))
  })
})
