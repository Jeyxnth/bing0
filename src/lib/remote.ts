import { collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, setDoc, type Unsubscribe } from 'firebase/firestore'
import type { Card } from './card'
import { db } from './firebase'
import { fromDoc, toDoc } from './cardDoc'

function need() {
  if (!db) throw new Error('Firebase is not configured')
  return db
}

export function cardPath(uid: string, year: number) {
  return doc(need(), 'users', uid, 'cards', String(year))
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

export async function readCard(uid: string, year: number): Promise<Card | null | 'corrupt'> {
  const snap = await getDoc(cardPath(uid, year))
  if (!snap.exists()) return null
  return fromDoc(snap.data()) ?? 'corrupt'
}

export function writeCard(uid: string, card: Card): Promise<void> {
  return setDoc(cardPath(uid, card.year), toDoc(card))
}

export function removeCard(uid: string, year: number): Promise<void> {
  return deleteDoc(cardPath(uid, year))
}

/** Replace an account card with a different one (a user's explicit choice). */
export async function replaceCard(uid: string, card: Card): Promise<void> {
  await removeCard(uid, card.year)
  await writeCard(uid, card)
}

export async function listYears(uid: string): Promise<number[]> {
  const snap = await getDocs(collection(need(), 'users', uid, 'cards'))
  return snap.docs.map((d) => Number(d.id)).filter(Number.isInteger).sort((a, b) => b - a)
}
