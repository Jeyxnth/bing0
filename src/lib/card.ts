export const APP_NAME = 'Year Bingo'

export const SIZES = [3, 4, 5] as const
export type Size = (typeof SIZES)[number]

export const MAX_SWAPS = 3
export const MAX_GOAL_LENGTH = 140
export const MAX_TARGET = 999

export type GoalKind = 'once' | 'count'

export interface Box {
  id: string
  text: string
  kind: GoalKind
  /** Only used when kind is 'count'. At least 2. */
  target: number
  /** Count goals: current count. Once goals: 1 when done, 0 when not. */
  progress: number
  free: boolean
  /** Hidden from the shared view. */
  hidden: boolean
}

export interface Card {
  version: 1
  year: number
  size: Size
  freeCentre: boolean
  boxes: Box[]
  status: 'draft' | 'locked'
  lockedAt: string | null
  swapsUsed: number
  updatedAt: string
  /** Set while a view-only link is on. Only cards in an account can be shared. */
  shareId: string | null
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

export function centreIndex(size: Size): number | null {
  return size % 2 === 1 ? Math.floor((size * size) / 2) : null
}

export function emptyBox(): Box {
  return { id: newId(), text: '', kind: 'once', target: 10, progress: 0, free: false, hidden: false }
}

function freeBox(): Box {
  return { ...emptyBox(), text: 'Free', free: true, progress: 1 }
}

export function createCard(year: number, size: Size = 5, freeCentre = true): Card {
  const centre = centreIndex(size)
  const useFree = freeCentre && centre !== null
  const boxes = Array.from({ length: size * size }, (_, i) =>
    useFree && i === centre ? freeBox() : emptyBox(),
  )
  return {
    version: 1,
    year,
    size,
    freeCentre: useFree,
    boxes,
    status: 'draft',
    lockedAt: null,
    swapsUsed: 0,
    updatedAt: new Date().toISOString(),
    shareId: null,
  }
}

export function isDone(box: Box): boolean {
  if (box.free) return true
  if (box.kind === 'count') return box.progress >= box.target
  return box.progress >= 1
}

export function hasContent(box: Box): boolean {
  return !box.free && box.text.trim().length > 0
}

function touch(card: Card): Card {
  return { ...card, updatedAt: new Date().toISOString() }
}

function writtenGoals(card: Card): Box[] {
  return card.boxes.filter(hasContent)
}

/**
 * Lay the card out again at a new size or free-centre setting.
 * Written goals keep their order; goals that no longer fit are returned as `lost`.
 */
export function layout(card: Card, size: Size, freeCentre: boolean): { card: Card; lost: Box[] } {
  const centre = centreIndex(size)
  const useFree = freeCentre && centre !== null
  const goals = writtenGoals(card)
  const capacity = size * size - (useFree ? 1 : 0)
  const kept = goals.slice(0, capacity)
  const lost = goals.slice(capacity)
  const queue = [...kept]
  const boxes: Box[] = []
  for (let i = 0; i < size * size; i++) {
    if (useFree && i === centre) boxes.push(freeBox())
    else boxes.push(queue.shift() ?? emptyBox())
  }
  return { card: touch({ ...card, size, freeCentre: useFree, boxes }), lost }
}

/** Fisher–Yates over every box except the free centre. `random` is injectable for tests. */
export function shuffle(card: Card, random: () => number = Math.random): Card {
  if (card.status !== 'draft') return card
  const movable = card.boxes.map((b, i) => (b.free ? -1 : i)).filter((i) => i >= 0)
  const items = movable.map((i) => card.boxes[i]!)
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[items[i], items[j]] = [items[j]!, items[i]!]
  }
  const boxes = [...card.boxes]
  movable.forEach((slot, k) => {
    boxes[slot] = items[k]!
  })
  return touch({ ...card, boxes })
}

/** Hide or show a goal on the shared page. Allowed on locked cards too. */
export function setHidden(card: Card, index: number, hidden: boolean): Card {
  const box = card.boxes[index]
  if (!box || box.free || box.hidden === hidden) return card
  return touch({ ...card, boxes: card.boxes.map((b, i) => (i === index ? { ...b, hidden } : b)) })
}

export function updateBox(card: Card, index: number, patch: Partial<Pick<Box, 'text' | 'kind' | 'target' | 'hidden'>>): Card {
  const box = card.boxes[index]
  if (!box || box.free) return card
  if (card.status === 'locked' && (patch.text !== undefined || patch.kind !== undefined || patch.target !== undefined)) {
    return card
  }
  const next: Box = { ...box, ...patch }
  // A goal is one line: stored texts are joined with newlines when the rules check them.
  if (patch.text !== undefined) next.text = patch.text.replace(/[\r\n]+/g, ' ').slice(0, MAX_GOAL_LENGTH)
  if (patch.target !== undefined) next.target = clampTarget(patch.target)
  const boxes = card.boxes.map((b, i) => (i === index ? next : b))
  return touch({ ...card, boxes })
}

export function clampTarget(n: number): number {
  if (!Number.isFinite(n)) return 2
  return Math.min(MAX_TARGET, Math.max(2, Math.round(n)))
}

export function emptyCount(card: Card): number {
  return card.boxes.filter((b) => !b.free && b.text.trim() === '').length
}

export function firstEmptyIndex(card: Card): number {
  return card.boxes.findIndex((b) => !b.free && b.text.trim() === '')
}

export function canLock(card: Card): boolean {
  return card.status === 'draft' && emptyCount(card) === 0
}

export function lock(card: Card): Card {
  if (!canLock(card)) return card
  const boxes = card.boxes.map((b) => ({ ...b, text: b.text.trim(), progress: b.free ? 1 : 0 }))
  return touch({ ...card, boxes, status: 'locked', lockedAt: new Date().toISOString() })
}

/** One-tap goal: toggle done. */
export function toggle(card: Card, index: number): Card {
  const box = card.boxes[index]
  if (card.status !== 'locked' || !box || box.free || box.kind !== 'once') return card
  return setProgress(card, index, box.progress >= 1 ? 0 : 1)
}

export function setProgress(card: Card, index: number, value: number): Card {
  const box = card.boxes[index]
  if (card.status !== 'locked' || !box || box.free) return card
  const max = box.kind === 'count' ? box.target : 1
  const progress = Math.min(max, Math.max(0, Math.round(value)))
  if (progress === box.progress) return card
  const boxes = card.boxes.map((b, i) => (i === index ? { ...b, progress } : b))
  return touch({ ...card, boxes })
}

export function swapsLeft(card: Card): number {
  return Math.max(0, MAX_SWAPS - card.swapsUsed)
}

export function canSwap(card: Card, index: number): boolean {
  const box = card.boxes[index]
  return card.status === 'locked' && !!box && !box.free && !isDone(box) && swapsLeft(card) > 0
}

/** Replace the goal in one unfinished box. Uses one swap and resets progress. */
export function swap(card: Card, index: number, goal: { text: string; kind: GoalKind; target: number }): Card {
  const text = goal.text.trim().slice(0, MAX_GOAL_LENGTH)
  if (!canSwap(card, index) || text === '') return card
  const old = card.boxes[index]!
  const next: Box = {
    ...old,
    id: newId(),
    text,
    kind: goal.kind,
    target: clampTarget(goal.target),
    progress: 0,
  }
  const boxes = card.boxes.map((b, i) => (i === index ? next : b))
  return touch({ ...card, boxes, swapsUsed: card.swapsUsed + 1 })
}
