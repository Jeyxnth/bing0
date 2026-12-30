import { isDone, type Card } from './card'

export type LineKind = 'row' | 'column' | 'diagonal'

export interface Line {
  /** Stable key, e.g. "row-1", "column-0", "diagonal-0". */
  key: string
  kind: LineKind
  /** 0-based position within its kind. Diagonal 0 runs top-left to bottom-right. */
  position: number
  cells: number[]
}

const cache = new Map<number, Line[]>()

export function linesFor(size: number): Line[] {
  const hit = cache.get(size)
  if (hit) return hit
  const lines: Line[] = []
  for (let r = 0; r < size; r++) {
    lines.push({ key: `row-${r}`, kind: 'row', position: r, cells: Array.from({ length: size }, (_, c) => r * size + c) })
  }
  for (let c = 0; c < size; c++) {
    lines.push({ key: `column-${c}`, kind: 'column', position: c, cells: Array.from({ length: size }, (_, r) => r * size + c) })
  }
  lines.push({ key: 'diagonal-0', kind: 'diagonal', position: 0, cells: Array.from({ length: size }, (_, i) => i * size + i) })
  lines.push({ key: 'diagonal-1', kind: 'diagonal', position: 1, cells: Array.from({ length: size }, (_, i) => i * size + (size - 1 - i)) })
  cache.set(size, lines)
  return lines
}

export function doneMask(card: Card): boolean[] {
  return card.boxes.map(isDone)
}

export function completedLines(size: number, done: readonly boolean[]): Line[] {
  return linesFor(size).filter((l) => l.cells.every((i) => done[i]))
}

export interface NearLine {
  line: Line
  /** The single unfinished box in this line. */
  missing: number
}

/** Lines with exactly one unfinished box. */
export function nearLines(size: number, done: readonly boolean[]): NearLine[] {
  const out: NearLine[] = []
  for (const line of linesFor(size)) {
    const open = line.cells.filter((i) => !done[i])
    if (open.length === 1) out.push({ line, missing: open[0]! })
  }
  return out
}

/** Unique boxes that would each complete at least one line, in box order. */
export function nearBoxes(size: number, done: readonly boolean[]): number[] {
  return [...new Set(nearLines(size, done).map((n) => n.missing))].sort((a, b) => a - b)
}

export function isFull(done: readonly boolean[]): boolean {
  return done.length > 0 && done.every(Boolean)
}

/** Lines complete in `next` that were not complete in `prev`. */
export function newlyCompleted(size: number, prev: readonly boolean[], next: readonly boolean[]): Line[] {
  const before = new Set(completedLines(size, prev).map((l) => l.key))
  return completedLines(size, next).filter((l) => !before.has(l.key))
}

const ORDINALS = ['First', 'Second', 'Third', 'Fourth', 'Fifth']

export function describeLine(line: Line): string {
  if (line.kind === 'diagonal') return line.position === 0 ? 'Diagonal from top left' : 'Diagonal from top right'
  return `${ORDINALS[line.position] ?? `#${line.position + 1}`} ${line.kind}`
}
