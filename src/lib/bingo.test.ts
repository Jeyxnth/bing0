import { describe, expect, it } from 'vitest'
import { completedLines, describeLine, isFull, linesFor, nearBoxes, nearLines, newlyCompleted } from './bingo'

const mask = (size: number, done: number[]) => Array.from({ length: size * size }, (_, i) => done.includes(i))

describe('linesFor', () => {
  it.each([3, 4, 5])('has rows, columns and two diagonals for %i', (size) => {
    const lines = linesFor(size)
    expect(lines).toHaveLength(size * 2 + 2)
    expect(lines.every((l) => l.cells.length === size)).toBe(true)
  })

  it('builds the 4x4 diagonals', () => {
    const d = linesFor(4).filter((l) => l.kind === 'diagonal')
    expect(d[0]!.cells).toEqual([0, 5, 10, 15])
    expect(d[1]!.cells).toEqual([3, 6, 9, 12])
  })
})

describe('completedLines', () => {
  it('finds a row', () => {
    expect(completedLines(3, mask(3, [3, 4, 5])).map((l) => l.key)).toEqual(['row-1'])
  })
  it('finds a column', () => {
    expect(completedLines(4, mask(4, [2, 6, 10, 14])).map((l) => l.key)).toEqual(['column-2'])
  })
  it('finds both diagonals through a shared centre', () => {
    const keys = completedLines(5, mask(5, [0, 6, 12, 18, 24, 4, 8, 16, 20])).map((l) => l.key)
    expect(keys).toEqual(['diagonal-0', 'diagonal-1'])
  })
  it('finds nothing on an empty card', () => {
    expect(completedLines(5, mask(5, []))).toEqual([])
  })
  it('counts every line on a full card', () => {
    expect(completedLines(3, mask(3, [0, 1, 2, 3, 4, 5, 6, 7, 8]))).toHaveLength(8)
  })
})

describe('nearLines', () => {
  it('returns lines missing exactly one box', () => {
    const near = nearLines(3, mask(3, [0, 1]))
    expect(near).toEqual([expect.objectContaining({ missing: 2, line: expect.objectContaining({ key: 'row-0' }) })])
  })
  it('ignores lines missing two boxes and complete lines', () => {
    expect(nearLines(3, mask(3, [0, 1, 2]))).toEqual([])
    expect(nearLines(3, mask(3, [0]))).toEqual([])
  })
  it('de-duplicates a box that finishes two lines', () => {
    // centre missing: completes row-1, column-1 and both diagonals
    const done = mask(3, [0, 1, 2, 3, 5, 6, 7, 8])
    expect(nearLines(3, done)).toHaveLength(4)
    expect(nearBoxes(3, done)).toEqual([4])
  })
})

describe('newlyCompleted', () => {
  it('reports only lines that were not already complete', () => {
    const prev = mask(3, [0, 1, 2, 3, 4])
    const next = mask(3, [0, 1, 2, 3, 4, 5])
    expect(newlyCompleted(3, prev, next).map((l) => l.key)).toEqual(['row-1'])
  })
  it('reports nothing when a box is undone', () => {
    expect(newlyCompleted(3, mask(3, [0, 1, 2]), mask(3, [0, 1]))).toEqual([])
  })
  it('reports nothing when state is unchanged, as on page load', () => {
    const m = mask(3, [0, 1, 2])
    expect(newlyCompleted(3, m, m)).toEqual([])
  })
})

describe('isFull', () => {
  it('is true only when every box is done', () => {
    expect(isFull(mask(3, [0, 1, 2, 3, 4, 5, 6, 7, 8]))).toBe(true)
    expect(isFull(mask(3, [0, 1, 2, 3, 4, 5, 6, 7]))).toBe(false)
    expect(isFull([])).toBe(false)
  })
})

describe('describeLine', () => {
  it('names lines in plain words', () => {
    const lines = linesFor(5)
    expect(describeLine(lines[1]!)).toBe('Second row')
    expect(describeLine(lines[5]!)).toBe('First column')
    expect(describeLine(lines[10]!)).toBe('Diagonal from top left')
  })
})
