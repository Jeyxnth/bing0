import { useId, useState, type KeyboardEvent, type RefObject } from 'react'
import { MAX_GOAL_LENGTH, MAX_TARGET, type GoalKind } from '../lib/card'

interface Props {
  text: string
  kind: GoalKind
  target: number
  onText: (v: string) => void
  onKind: (v: GoalKind) => void
  onTarget: (v: number) => void
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void
  inputRef?: RefObject<HTMLInputElement | null>
  label: string
  hint?: string
  /** Changes when a different box is shown, to drop half-typed numbers. */
  resetKey?: string
}

/** The goal text, and whether it is one tap or a counter. Shared by the editor and swaps. */
export function GoalFields({ text, kind, target, onText, onKind, onTarget, onKeyDown, inputRef, label, hint, resetKey }: Props) {
  const id = useId()
  // Keep what is typed until blur, so "12" can pass through "1" without being clamped.
  const [typed, setTyped] = useState<string | null>(null)
  const [lastKey, setLastKey] = useState(resetKey)
  if (lastKey !== resetKey) {
    setLastKey(resetKey)
    setTyped(null)
  }
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor={`${id}-text`} className="block font-semibold">
          {label}
        </label>
        {hint && (
          <p id={`${id}-hint`} className="mt-0.5 text-sm text-muted">
            {hint}
          </p>
        )}
        <input
          ref={inputRef}
          id={`${id}-text`}
          type="text"
          value={text}
          maxLength={MAX_GOAL_LENGTH}
          placeholder="Write a goal"
          autoComplete="off"
          enterKeyHint="next"
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={(e) => onText(e.target.value)}
          onKeyDown={onKeyDown}
          className="mt-2 block w-full border-b-2 border-ink bg-transparent py-2 outline-none focus-visible:bg-paper-deep"
        />
      </div>

      <fieldset>
        <legend className="sr-only">How it is finished</legend>
        <div className="flex flex-wrap items-center gap-x-4">
          <label className="choice">
            <input type="radio" className="sr-only" name={`${id}-kind`} checked={kind === 'once'} onChange={() => onKind('once')} />
            One tap
          </label>
          <label className="choice">
            <input type="radio" className="sr-only" name={`${id}-kind`} checked={kind === 'count'} onChange={() => onKind('count')} />
            Counter
          </label>
          {kind === 'count' && (
            <label className="flex items-center gap-2">
              <span>Target</span>
              <input
                type="number"
                inputMode="numeric"
                min={2}
                max={MAX_TARGET}
                value={typed ?? String(target)}
                onChange={(e) => {
                  setTyped(e.target.value)
                  const n = e.target.valueAsNumber
                  if (Number.isFinite(n) && n >= 2 && n <= MAX_TARGET) onTarget(n)
                }}
                onBlur={() => {
                  const n = Number(typed)
                  if (typed !== null && Number.isFinite(n)) onTarget(n)
                  setTyped(null)
                }}
                className="w-20 border-b-2 border-ink bg-transparent py-1 text-center outline-none focus-visible:bg-paper-deep"
              />
            </label>
          )}
        </div>
      </fieldset>
    </div>
  )
}
