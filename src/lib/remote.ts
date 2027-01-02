import {
  collection,
  doc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  onSnapshot,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore'
import type { Card } from './card'
import { db } from './firebase'
import { fromDoc, toDoc } from './cardDoc'
import { fromPublic, toPublic } from './share'

function need() {
  if (!db) throw new Error('Firebase is not configured')
  return db
}

export function cardPath(uid: string, year: number) {
  return doc(need(), 'users', uid, 'cards', String(year))
}

function publicPath(shareId: string) {
  return doc(need(), 'publicCards', shareId)
}

export type RemoteSnapshot =
  | { status: 'missing'; fromCache: boolean }
  | { status: 'ok'; card: Card; pending: boolean; fromCache: boolean }
  | { status: 'corrupt' }

export function watchCard(uid: string, year: number, onData: (s: RemoteSnapshot) => void, onError: (e: Error) => void): Unsubscribe {
  return onSnapshot(
    cardPath(uid, year),
    { includeMetadataChanges: true },
    (snap) => {
      const fromCache = snap.metadata.fromCache
      if (!snap.exists()) return onData({ status: 'missing', fromCache })
      const card = fromDoc(snap.data())
      onData(card ? { status: 'ok', card, pending: snap.metadata.hasPendingWrites, fromCache } : { status: 'corrupt' })
    },
    onError,
  )
}

/**
 * Save a card and, while it is shared, its public copy, in one batch so they never drift apart.
 * `stale` lists public copies to delete in the same batch: links that were turned off or replaced.
 */
export function saveCard(uid: string, card: Card, stale: string[] = []): Promise<void> {
  const b = writeBatch(need())
  b.set(cardPath(uid, card.year), toDoc(card))
  if (card.shareId) b.set(publicPath(card.shareId), toPublic(card, uid))
  for (const id of stale) if (id !== card.shareId) b.delete(publicPath(id))
  return b.commit()
}

/** Delete a card and any public copies of it. */
export function deleteCard(uid: string, year: number, shareIds: (string | null)[]): Promise<void> {
  const b = writeBatch(need())
  b.delete(cardPath(uid, year))
  for (const id of new Set(shareIds)) if (id) b.delete(publicPath(id))
  return b.commit()
}

/**
 * Replace an account card with a different one (a user's explicit choice), dropping the old card's link.
 * Delete first: as an update, the rules would refuse a draft replacing a locked card.
 */
export async function replaceCard(uid: string, card: Card, old: Card): Promise<void> {
  await deleteCard(uid, card.year, [old.shareId])
  await saveCard(uid, { ...card, shareId: null })
}

/** Years that have a card in the account, newest first. Uses the offline cache when there is no connection. */
export async function listYears(uid: string): Promise<number[]> {
  const snap = await getDocs(collection(need(), 'users', uid, 'cards'))
  return snap.docs.map((d) => Number(d.id)).filter(Number.isInteger).sort((a, b) => b - a)
}

/** Delete every card in the account and every public copy. Reads from the server so nothing is missed. */
export async function deleteAllCards(uid: string): Promise<void> {
  const snap = await getDocsFromServer(collection(need(), 'users', uid, 'cards'))
  const b = writeBatch(need())
  for (const d of snap.docs) {
    b.delete(d.ref)
    const shareId: unknown = d.get('shareId')
    if (typeof shareId === 'string' && shareId) b.delete(publicPath(shareId))
  }
  await b.commit()
}

export type SharedResult = { status: 'ok'; card: Card } | { status: 'missing' } | { status: 'offline' } | { status: 'error' }

/** Fetch a shared card from the server, never the cache, so a link that was turned off stops working at once. */
export async function readShared(shareId: string): Promise<SharedResult> {
  try {
    const snap = await getDocFromServer(publicPath(shareId))
    if (!snap.exists()) return { status: 'missing' }
    const card = fromPublic(snap.data())
    return card ? { status: 'ok', card } : { status: 'missing' }
  } catch (e) {
    const code = (e as { code?: string }).code
    if (code === 'unavailable' || !navigator.onLine) return { status: 'offline' }
    return { status: 'error' }
  }
}
