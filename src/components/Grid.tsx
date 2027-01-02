import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { isDone, type Box, type Card } from '../lib/card'
import type { Line } from '../lib/bingo'

interface Props {
  card: Card
  selected: number | null
  near: ReadonlySet<number>
  completed: Line[]
  newLines: ReadonlySet<string>
  fullNew: boolean
  onActivate: (index: number) => void
  /** Index of the empty box that shows the single example placeholder. */
  placeholderIndex: number
  labelledBy: string
  /** Shared pages and past cards: boxes open but nothing changes. */
  readOnly?: boolean
}

function describe(box: Box, card: Card, near: boolean): string {
  if (box.free) return 'Free box. Done.'
  const text = box.text.trim()
  // A shared card's hidden goals arrive with no text.
  if (box.hidden && !text) return `Hidden goal. ${isDone(box) ? 'Done.' : 'Not done.'}`
  if (card.status === 'draft') {
    if (!text) return 'Empty.'
    return box.kind === 'count' ? `${text}. Counter to ${box.target}.` : `${text}.`
  }
  const parts = [text + '.']
  if (box.kind === 'count') parts.push(`${box.progress} of ${box.target}.`)
  parts.push(isDone(box) ? 'Done.' : 'Not done.')
  if (near) parts.push('Finishes a line.')
  if (box.hidden) parts.push('Hidden on your shared page.')
  return parts.join(' ')
}

export function Grid({ card, selected, near, completed, newLines, fullNew, onActivate, placeholderIndex, labelledBy, readOnly = false }: Props) {
  const { size } = card
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const focusIndex = selected ?? 0

  const move = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const r = Math.floor(index / size)
    const c = index % size
    let next: number | null = null
    switch (e.key) {
      case 'ArrowRight':
        next = c < size - 1 ? index + 1 : null
        break
      case 'ArrowLeft':
        next = c > 0 ? index - 1 : null
        break
      case 'ArrowDown':
        next = r < size - 1 ? index + size : null
        break
      case 'ArrowUp':
        next = r > 0 ? index - size : null
        break
      case 'Home':
        next = e.ctrlKey ? 0 : r * size
        break
      case 'End':
        next = e.ctrlKey ? size * size - 1 : r * size + size - 1
        break
      default:
        return
    }
    e.preventDefault()
    if (next !== null) refs.current[next]?.focus()
  }

  const setOrigin = (e: PointerEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--x', `${e.clientX - rect.left}px`)
    e.currentTarget.style.setProperty('--y', `${e.clientY - rect.top}px`)
  }

  const clearOrigin = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.currentTarget.style.setProperty('--x', '50%')
      e.currentTarget.style.setProperty('--y', '50%')
    }
  }

  const rows = Array.from({ length: size }, (_, r) => card.boxes.slice(r * size, r * size + size))

  return (
    <div
      role="grid"
      aria-labelledby={labelledBy}
      aria-rowcount={size}
      aria-colcount={size}
      className={`card-grid bingo-${size}`}
      data-full-new={fullNew}
      style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
    >
      {rows.map((row, r) => (
        <div role="row" key={r} aria-rowindex={r + 1} className="contents">
          {row.map((box, c) => {
            const i = r * size + c
            const done = card.status === 'locked' || box.free ? isDone(box) : false
            const isNear = card.status === 'locked' && near.has(i)
            const counter = !box.free && box.kind === 'count' && box.text.trim() !== ''
            const text = box.text.trim()
            return (
              <div role="gridcell" key={box.id} aria-colindex={c + 1} className="contents">
                <button
                  ref={(el) => {
                    refs.current[i] = el
                  }}
                  type="button"
                  className="cell"
                  tabIndex={i === focusIndex ? 0 : -1}
                  data-done={done}
                  data-near={isNear}
                  data-counter={counter}
                  data-locked={card.status === 'locked' && !box.free}
                  data-selected={selected === i}
                  aria-pressed={!readOnly && card.status === 'locked' && box.kind === 'once' && !box.free ? done : undefined}
                  aria-label={`Row ${r + 1}, column ${c + 1}. ${describe(box, card, isNear)}`}
                  style={{ '--i': i } as CSSProperties}
                  onPointerDown={setOrigin}
                  onKeyDown={(e) => {
                    clearOrigin(e)
                    move(e, i)
                  }}
                  onClick={() => onActivate(i)}
                >
                  <span className="cell-fill" aria-hidden="true" />
                  {box.free ? (
                    <span className="cell-text cell-free" aria-hidden="true">
                      Free
                    </span>
                  ) : (
                    <span className="cell-text" aria-hidden="true">
                      {text ? (
                        <span>{text}</span>
                      ) : box.hidden ? (
                        <span className="cell-empty">Hidden</span>
                      ) : i === placeholderIndex && card.status === 'draft' ? (
                        <span className="cell-empty">Write a goal</span>
                      ) : null}
                    </span>
                  )}
                  {counter && (
                    <span className="cell-count" aria-hidden="true">
                      {box.progress}/{box.target}
                    </span>
                  )}
                  {card.status === 'locked' && !box.free && (
                    <span aria-hidden="true">
                      {isNear && !done && <span className="punch punch-target" />}
                      <span className="punch punch-hole" />
                    </span>
                  )}
                </button>
              </div>
            )
          })}
        </div>
      ))}
      <svg className="strikes" viewBox={`0 0 ${size} ${size}`} preserveAspectRatio="none" aria-hidden="true">
        {completed.map((line) => {
          const first = line.cells[0]!
          const last = line.cells[line.cells.length - 1]!
          const p = (i: number) => [(i % size) + 0.5, Math.floor(i / size) + 0.5] as const
          const [x1, y1] = p(first)
          const [x2, y2] = p(last)
          const dx = Math.sign(x2 - x1) * 0.28
          const dy = Math.sign(y2 - y1) * 0.28
          return (
            <line
              key={line.key}
              className="strike"
              data-new={newLines.has(line.key)}
              x1={x1 - dx}
              y1={y1 - dy}
              x2={x2 + dx}
              y2={y2 + dy}
            />
          )
        })}
      </svg>
    </div>
  )
}
