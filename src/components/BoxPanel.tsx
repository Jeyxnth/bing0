import { useState } from 'react'
import { canSwap, isDone, setHidden, setProgress, swap, swapsLeft, toggle, type Card, type GoalKind } from '../lib/card'
import { GoalFields } from './GoalFields'

interface Props {
  card: Card
  index: number
  update: (fn: (card: Card) => Card) => void
  onClose: () => void
  /** Signed in, so the card can be shared and goals hidden from it. */
  canShare: boolean
}

/** An opened box on a locked card: full text, progress and the swap. */
export function BoxPanel({ card, index, update, onClose, canShare }: Props) {
  const box = card.boxes[index]
  const [swapping, setSwapping] = useState<{ text: string; kind: GoalKind; target: number } | null>(null)
  if (!box) return null

  const done = isDone(box)
  const left = swapsLeft(card)

  if (box.free) {
    return (
      <section aria-label="Opened box" className="space-y-2">
        <p className="text-lg font-semibold">Free box</p>
        <p className="text-muted">It counts as done in every line it's part of.</p>
      </section>
    )
  }

  if (swapping) {
    return (
      <section aria-label="Swap goal" className="space-y-4">
        <p className="text-sm text-muted">
          Replacing <span className="text-ink">{box.text}</span>
        </p>
        <GoalFields
          label="New goal"
          text={swapping.text}
          kind={swapping.kind}
          target={swapping.target}
          onText={(text) => setSwapping({ ...swapping, text })}
          onKind={(kind) => setSwapping({ ...swapping, kind })}
          onTarget={(target) => setSwapping({ ...swapping, target })}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setSwapping(null)
          }}
        />
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="btn btn-solid"
            disabled={swapping.text.trim() === ''}
            onClick={() => {
              update((c) => swap(c, index, swapping))
              setSwapping(null)
            }}
          >
            Use 1 of {left} swaps
          </button>
          <button type="button" className="btn" onClick={() => setSwapping(null)}>
            Cancel
          </button>
        </div>
      </section>
    )
  }

  return (
    <section aria-label="Opened box" className="space-y-4">
      <p className="text-lg leading-snug font-semibold break-words">{box.text}</p>

      {box.kind === 'count' ? (
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="btn w-12 px-0 text-xl"
            aria-label="Minus one"
            disabled={box.progress <= 0}
            onClick={() => update((c) => setProgress(c, index, box.progress - 1))}
          >
            −
          </button>
          <p className="min-w-24 text-center text-2xl font-bold tabular-nums" aria-live="polite" aria-atomic="true">
            {box.progress}/{box.target}
            <span className="sr-only">{done ? ', done' : ''}</span>
          </p>
          <button
            type="button"
            className="btn w-12 px-0 text-xl"
            aria-label="Plus one"
            disabled={box.progress >= box.target}
            onClick={() => update((c) => setProgress(c, index, box.progress + 1))}
          >
            +
          </button>
          {done && <span className="font-semibold">Done</span>}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <p className="font-semibold">{done ? 'Done' : 'Not done yet'}</p>
          <button type="button" className="btn" onClick={() => update((c) => toggle(c, index))}>
            {done ? 'Undo' : 'Mark done'}
          </button>
        </div>
      )}

      {canShare && (
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            className="size-5 accent-ink"
            checked={box.hidden}
            onChange={(e) => {
              const hide = e.currentTarget.checked
              update((c) => setHidden(c, index, hide))
            }}
          />
          Hide this goal on the shared card
        </label>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        {!done && (
          <button
            type="button"
            className="link"
            disabled={!canSwap(card, index)}
            onClick={() => setSwapping({ text: '', kind: 'once', target: 10 })}
          >
            {left > 0 ? 'Swap this goal' : 'No swaps left'}
          </button>
        )}
        <button type="button" className="link text-muted" onClick={onClose}>
          Close
        </button>
      </div>
    </section>
  )
}
