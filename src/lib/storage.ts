import { MAX_GOAL_LENGTH, MAX_SWAPS, MAX_TARGET, SIZES, centreIndex, type Box, type Card, type Size } from './card'

const PREFIX = 'yearbingo:v1:card:'
export const SHARE_ID = /^[A-Za-z0-9_-]{32,64}$/

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null
}

function parseBox(v: unknown): Box | null {
  if (!isObj(v)) return null
  const { id, text, kind, target, progress, free, hidden } = v
  if (typeof id !== 'string' || typeof text !== 'string' || text.length > MAX_GOAL_LENGTH) return null
  if (kind !== 'once' && kind !== 'count') return null
  if (typeof target !== 'number' || target < 2 || target > MAX_TARGET) return null
  if (typeof progress !== 'number' || progress < 0) return null
  if (typeof free !== 'boolean' || typeof hidden !== 'boolean') return null
  const max = kind === 'count' ? target : 1
  return { id, text, kind, target, progress: Math.min(progress, max), free, hidden }
}

/** Validate anything read from storage. Returns null rather than a half-broken card. */
export function parseCard(v: unknown): Card | null {
  if (!isObj(v) || v.version !== 1) return null
  const { year, size, freeCentre, boxes, status, lockedAt, swapsUsed, updatedAt, shareId } = v
  if (typeof year !== 'number' || !Number.isInteger(year)) return null
  if (!SIZES.includes(size as Size)) return null
  if (typeof freeCentre !== 'boolean') return null
  if (status !== 'draft' && status !== 'locked') return null
  if (typeof swapsUsed !== 'number' || swapsUsed < 0 || swapsUsed > MAX_SWAPS) return null
  if (lockedAt !== null && typeof lockedAt !== 'string') return null
  if (typeof updatedAt !== 'string') return null
  // Cards saved before sharing existed have no shareId.
  if (shareId !== undefined && shareId !== null && (typeof shareId !== 'string' || !SHARE_ID.test(shareId))) return null
  if (!Array.isArray(boxes) || boxes.length !== (size as number) ** 2) return null
  const parsed = boxes.map(parseBox)
  if (parsed.some((b) => b === null)) return null
  const centre = centreIndex(size as Size)
  const ok = (parsed as Box[]).every((b, i) => b.free === (freeCentre && i === centre))
  if (!ok) return null
  return {
    version: 1,
    year,
    size: size as Size,
    freeCentre,
    boxes: parsed as Box[],
    status,
    lockedAt,
    swapsUsed,
    updatedAt,
    shareId: (shareId as string | null | undefined) ?? null,
  }
}

export type LoadResult = { status: 'ok'; card: Card | null } | { status: 'corrupt' } | { status: 'unavailable' }

export function loadLocal(year: number): LoadResult {
  let raw: string | null
  try {
    raw = localStorage.getItem(PREFIX + year)
  } catch {
    return { status: 'unavailable' }
  }
  if (raw === null) return { status: 'ok', card: null }
  try {
    const card = parseCard(JSON.parse(raw))
    return card ? { status: 'ok', card } : { status: 'corrupt' }
  } catch {
    return { status: 'corrupt' }
  }
}

/** Returns false when the browser refuses to store (private mode, full storage). */
export function saveLocal(card: Card): boolean {
  try {
    localStorage.setItem(PREFIX + card.year, JSON.stringify(card))
    return true
  } catch {
    return false
  }
}

export function removeLocal(year: number): void {
  try {
    localStorage.removeItem(PREFIX + year)
  } catch {
    /* nothing to remove */
  }
}

export function localYears(): number[] {
  const years: number[] = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k?.startsWith(PREFIX)) {
        const y = Number(k.slice(PREFIX.length))
        if (Number.isInteger(y)) years.push(y)
      }
    }
  } catch {
    /* storage unavailable */
  }
  return years.sort((a, b) => b - a)
}
