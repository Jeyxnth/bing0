import { useState, type KeyboardEvent } from 'react'
import {
  MAX_SWAPS,
  SIZES,
  canLock,
  centreIndex,
  emptyCount,
  firstEmptyIndex,
  layout,
  lock,
  shuffle,
  updateBox,
  type Card,
  type Size,
} from '../lib/card'
import { ConfirmDialog } from './ConfirmDialog'
import { GoalFields } from './GoalFields'

interface Props {
  card: Card
  selected: number
  onSelect: (index: number) => void
  update: (fn: (card: Card) => Card) => void
  inputRef: React.RefObject<HTMLInputElement | null>
  onLocked: () => void
}

function nextEditable(card: Card, from: number, step: 1 | -1): number {
  const n = card.boxes.length
  for (let k = 1; k <= n; k++) {
    const i = (from + step * k + n) % n
    if (!card.boxes[i]!.free) return i
  }
  return from
}

export function DraftPanel({ card, selected, onSelect, update, inputRef, onLocked }: Props) {
  const box = card.boxes[selected]
  const [pending, setPending] = useState<{ size: Size; free: boolean; lost: number } | null>(null)
  const [confirmLock, setConfirmLock] = useState(false)
  const [shuffled, setShuffled] = useState(0)

  const empty = emptyCount(card)
  const total = card.boxes.filter((b) => !b.free).length
  const odd = centreIndex(card.size) !== null

  const changeLayout = (size: Size, free: boolean) => {
    const { lost } = layout(card, size, free)
    if (lost.length > 0) setPending({ size, free, lost: lost.length })
    else applyLayout(size, free)
  }

  const applyLayout = (size: Size, free: boolean) => {
    update((c) => layout(c, size, free).card)
    setPending(null)
    onSelect(0)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      onSelect(nextEditable(card, selected, e.shiftKey ? -1 : 1))
    }
  }

  return (
    <div className="space-y-8">
      {box && !box.free && (
        <section aria-label="Edit goal">
          <GoalFields
            resetKey={box.id}
            inputRef={inputRef}
            label={`Box ${selected + 1 - (card.freeCentre && selected > (centreIndex(card.size) ?? 99) ? 1 : 0)} of ${total}`}
            hint="Enter moves to the next box."
            text={box.text}
            kind={box.kind}
            target={box.target}
            onText={(text) => update((c) => updateBox(c, selected, { text }))}
            onKind={(kind) => update((c) => updateBox(c, selected, { kind }))}
            onTarget={(target) => update((c) => updateBox(c, selected, { target }))}
            onKeyDown={onKeyDown}
          />
        </section>
      )}

      <section aria-label="Card setup" className="space-y-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
          <fieldset className="flex items-center gap-1">
            <legend className="sr-only">Card size</legend>
            <span className="mr-2 font-semibold" aria-hidden="true">
              Size
            </span>
            {SIZES.map((s) => (
              <label key={s} className="choice">
                <input
                  type="radio"
                  className="sr-only"
                  name="size"
                  checked={card.size === s}
                  onChange={() => changeLayout(s, card.freeCentre || (centreIndex(card.size) === null && s % 2 === 1))}
                />
                <span aria-label={`${s} by ${s}`}>
                  {s}×{s}
                </span>
              </label>
            ))}
          </fieldset>

          {odd && (
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={card.freeCentre}
                onChange={(e) => changeLayout(card.size, e.target.checked)}
                className="size-5 accent-ink"
              />
              Free centre box
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button
            type="button"
            className="btn"
            disabled={card.boxes.filter((b) => !b.free && b.text.trim()).length < 2}
            onClick={() => {
              update((c) => shuffle(c))
              setShuffled((n) => n + 1)
            }}
          >
            Shuffle
          </button>
          <p className="text-sm text-muted" aria-live="polite">
            {shuffled > 0 ? 'Goals rearranged.' : ''}
          </p>
        </div>
      </section>

      <section aria-label="Start" className="space-y-2 border-t-2 border-ink pt-5">
        <button
          type="button"
          className="btn btn-solid w-full sm:w-auto"
          aria-describedby="start-status"
          onClick={() => {
            if (canLock(card)) setConfirmLock(true)
            else {
              const i = firstEmptyIndex(card)
              if (i >= 0) onSelect(i)
              requestAnimationFrame(() => inputRef.current?.focus())
            }
          }}
        >
          Start my year
        </button>
        <p id="start-status" className="text-sm text-muted">
          {empty === 0
            ? 'Every box has a goal.'
            : empty === 1
              ? '1 box left to fill.'
              : `${empty} boxes left to fill.`}
        </p>
      </section>

      <ConfirmDialog
        open={pending !== null}
        title={pending ? `Remove ${pending.lost} ${pending.lost === 1 ? 'goal' : 'goals'}?` : ''}
        confirmLabel="Remove and resize"
        cancelLabel="Keep my goals"
        destructive
        onCancel={() => setPending(null)}
        onConfirm={() => pending && applyLayout(pending.size, pending.free)}
      >
        <p>
          The new layout has fewer boxes, so the last {pending?.lost === 1 ? 'goal' : `${pending?.lost} goals`} you wrote won't
          fit.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={confirmLock}
        title={`Lock your ${card.year} card?`}
        confirmLabel="Start my year"
        cancelLabel="Keep editing"
        onCancel={() => setConfirmLock(false)}
        onConfirm={() => {
          update(lock)
          setConfirmLock(false)
          onLocked()
        }}
      >
        <p>Goals, size and order can't change after this.</p>
        <p>You'll still get {MAX_SWAPS} swaps to replace goals in unfinished boxes.</p>
      </ConfirmDialog>
    </div>
  )
}
