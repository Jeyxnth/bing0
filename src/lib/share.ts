import { isDone, type Card, type GoalKind } from './card'
import { SHARE_ID, parseCard } from './storage'

/**
 * The copy of a card that a shared link shows, stored at publicCards/{shareId}.
 * Hidden goals keep only whether they are done: their text, kind and counts are never written here,
 * so they never reach a viewer.
 */
export interface PublicDoc {
  version: 1
  ownerUid: string
  year: number
  size: number
  freeCentre: boolean
  updatedAt: string
  /** Box number → text, for visible boxes only. */
  texts: Record<string, string>
  /** Box numbers of hidden goals. They have no entry in `texts`. */
  hiddenBoxes: string[]
  kinds: GoalKind[]
  targets: number[]
  progress: number[]
  free: boolean[]
}

/** 32 random bytes as base64url: 43 characters. */
export function newShareId(): string {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  let bin = ''
  bytes.forEach((b) => (bin += String.fromCharCode(b)))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function isShareId(id: string): boolean {
  return SHARE_ID.test(id)
}

export function toPublic(card: Card, ownerUid: string): PublicDoc {
  const boxes = card.boxes.map((b) => {
    if (!b.hidden || b.free) return b
    return { ...b, text: '', kind: 'once' as const, target: 2, progress: isDone(b) ? 1 : 0 }
  })
  return {
    version: 1,
    ownerUid,
    year: card.year,
    size: card.size,
    freeCentre: card.freeCentre,
    updatedAt: card.updatedAt,
    texts: Object.fromEntries(boxes.flatMap((b, i) => (b.hidden && !b.free ? [] : [[String(i), b.text]]))),
    hiddenBoxes: boxes.flatMap((b, i) => (b.hidden && !b.free ? [String(i)] : [])),
    kinds: boxes.map((b) => b.kind),
    targets: boxes.map((b) => b.target),
    progress: boxes.map((b) => b.progress),
    free: boxes.map((b) => b.free),
  }
}

/** Rebuild a read-only card for the shared page. Returns null for anything malformed. */
export function fromPublic(data: unknown): Card | null {
  if (typeof data !== 'object' || data === null) return null
  const d = data as Record<string, unknown>
  if (typeof d.size !== 'number') return null
  const n = d.size * d.size
  const lists = [d.kinds, d.targets, d.progress, d.free]
  if (!lists.every((l) => Array.isArray(l) && l.length === n)) return null
  if (typeof d.texts !== 'object' || d.texts === null || !Array.isArray(d.hiddenBoxes)) return null
  const texts = d.texts as Record<string, unknown>
  const hidden = new Set(d.hiddenBoxes.map(String))
  const at = (l: unknown, i: number) => (l as unknown[])[i]
  const boxes = Array.from({ length: n }, (_, i) => {
    const isHidden = hidden.has(String(i))
    return {
      id: `shared-${i}`,
      text: isHidden ? '' : texts[String(i)],
      kind: at(d.kinds, i),
      target: at(d.targets, i),
      progress: at(d.progress, i),
      free: at(d.free, i),
      hidden: isHidden,
    }
  })
  return parseCard({
    version: 1,
    year: d.year,
    size: d.size,
    freeCentre: d.freeCentre,
    boxes,
    status: 'locked',
    lockedAt: null,
    swapsUsed: 0,
    updatedAt: d.updatedAt,
    shareId: null,
  })
}
