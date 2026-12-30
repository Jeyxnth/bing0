import type { Card, GoalKind } from './card'
import { parseCard } from './storage'

/**
 * How a card is stored in Firestore: one list per box field.
 * Security rules can check a whole list of kinds or flags in one expression, which keeps a 5x5 card
 * under the 1000-expression limit. The app itself always works with `Card`.
 */
export interface CardDoc {
  version: 1
  year: number
  size: number
  freeCentre: boolean
  status: 'draft' | 'locked'
  lockedAt: string | null
  swapsUsed: number
  updatedAt: string
  shareId?: string | null
  ids: string[]
  texts: string[]
  kinds: GoalKind[]
  targets: number[]
  progress: number[]
  free: boolean[]
  hidden: boolean[]
}

export function toDoc(card: Card): CardDoc {
  const { boxes, ...rest } = card
  return {
    ...rest,
    ids: boxes.map((b) => b.id),
    texts: boxes.map((b) => b.text),
    kinds: boxes.map((b) => b.kind),
    targets: boxes.map((b) => b.target),
    progress: boxes.map((b) => b.progress),
    free: boxes.map((b) => b.free),
    hidden: boxes.map((b) => b.hidden),
  }
}

function isList(v: unknown, n: number): v is unknown[] {
  return Array.isArray(v) && v.length === n
}

/** Rebuild and validate a card. Returns null for anything malformed. */
export function fromDoc(data: unknown): Card | null {
  if (typeof data !== 'object' || data === null) return null
  const d = data as Record<string, unknown>
  const size = d.size
  if (typeof size !== 'number') return null
  const n = size * size
  const { ids, texts, kinds, targets, progress, free, hidden, ...rest } = d
  if (![ids, texts, kinds, targets, progress, free, hidden].every((l) => isList(l, n))) return null
  const at = (l: unknown, i: number) => (l as unknown[])[i]
  const boxes = Array.from({ length: n }, (_, i) => ({
    id: at(ids, i),
    text: at(texts, i),
    kind: at(kinds, i),
    target: at(targets, i),
    progress: at(progress, i),
    free: at(free, i),
    hidden: at(hidden, i),
  }))
  return parseCard({ ...rest, boxes })
}
