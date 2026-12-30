import { useEffect, useMemo, useRef, useState } from 'react'
import { APP_NAME, firstEmptyIndex, isDone, swapsLeft, toggle, type Card } from './lib/card'
import { completedLines, describeLine, doneMask, isFull, nearBoxes, newlyCompleted, type Line } from './lib/bingo'
import { defaultYear, selectableYears } from './lib/year'
import { useLocalCard } from './useLocalCard'
import { Grid } from './components/Grid'
import { DraftPanel } from './components/DraftPanel'
import { BoxPanel } from './components/BoxPanel'

type Notice = { kind: 'bingo' | 'full'; text: string; id: number }

export default function App() {
  const years = selectableYears()
  const [year, setYear] = useState(defaultYear)
  const { state, update, reset } = useLocalCard(year)

  return (
    <div className="mx-auto max-w-[1080px] px-4 pt-3 pb-20 sm:px-8 sm:pt-6">
      <header className="flex items-center justify-between gap-4">
        <p className="font-semibold">{APP_NAME}</p>
        <div role="group" aria-label="Year" className="flex">
          {years.map((y) => (
            <button key={y} type="button" className="choice" aria-pressed={y === year} onClick={() => setYear(y)}>
              {y}
            </button>
          ))}
        </div>
      </header>

      {state.status === 'corrupt' ? (
        <main className="mt-10 max-w-md space-y-4">
          <h1 className="text-2xl font-bold">The saved {year} card can't be read.</h1>
          <p>It may have been changed outside this site. Starting a new card replaces it.</p>
          <button type="button" className="btn btn-solid" onClick={reset}>
            Start a new {year} card
          </button>
        </main>
      ) : (
        <CardView key={year} card={state.card} saveFailed={state.saveFailed} update={update} />
      )}
    </div>
  )
}

function CardView({ card, saveFailed, update }: { card: Card; saveFailed: boolean; update: (fn: (c: Card) => Card) => void }) {
  const locked = card.status === 'locked'
  const [selected, setSelected] = useState<number | null>(() => (locked ? null : Math.max(0, firstEmptyIndex(card))))
  const inputRef = useRef<HTMLInputElement>(null)

  const done = useMemo(() => doneMask(card), [card])
  const completed = useMemo(() => (locked ? completedLines(card.size, done) : []), [locked, card.size, done])
  const near = useMemo(() => (locked ? nearBoxes(card.size, done) : []), [locked, card.size, done])
  const nearSet = useMemo(() => new Set(near), [near])
  const full = locked && isFull(done)

  // Celebrate only lines completed by an action in this session, never on load.
  const prev = useRef<{ done: boolean[]; locked: boolean } | null>(null)
  const [newLines, setNewLines] = useState<ReadonlySet<string>>(new Set())
  const [fullNew, setFullNew] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)

  useEffect(() => {
    const before = prev.current
    prev.current = { done, locked }
    if (!before || !before.locked || !locked) return
    const fresh: Line[] = newlyCompleted(card.size, before.done, done)
    if (fresh.length === 0) return
    setNewLines(new Set(fresh.map((l) => l.key)))
    if (isFull(done) && !isFull(before.done)) {
      setFullNew(true)
      setNotice({ kind: 'full', text: `Full card. Every goal for ${card.year} is done.`, id: Date.now() })
    } else {
      const names = fresh.map((l, k) => (k === 0 ? describeLine(l) : describeLine(l).toLowerCase()))
      setNotice({ kind: 'bingo', text: `Bingo. ${names.join(' and ')}.`, id: Date.now() })
    }
  }, [done, locked, card.size, card.year])

  useEffect(() => {
    if (!notice) return
    const t = window.setTimeout(() => {
      setNotice(null)
      setNewLines(new Set())
      setFullNew(false)
    }, notice.kind === 'full' ? 6000 : 4000)
    return () => window.clearTimeout(t)
  }, [notice])

  const [nearPick, setNearPick] = useState(0)
  const featured = near.length ? near[nearPick % near.length]! : null

  const activate = (i: number) => {
    setSelected(i)
    if (!locked) {
      requestAnimationFrame(() => inputRef.current?.focus())
      return
    }
    const box = card.boxes[i]
    if (box && !box.free && box.kind === 'once') update((c) => toggle(c, i))
  }

  const titleId = 'card-title'
  const placeholderIndex = firstEmptyIndex(card)

  return (
    <main className="mt-5 lg:mt-8 [&>div]:max-w-[600px] lg:grid lg:grid-cols-[minmax(0,600px)_minmax(280px,1fr)] lg:gap-14">
      <div>
        <h1 id={titleId} className="wide text-[clamp(64px,19vw,112px)] leading-[0.82] font-extrabold tracking-[-0.03em]">
          <span className="sr-only">{locked ? 'Your card for ' : 'Your draft card for '}</span>
          {card.year}
        </h1>

        <div className="mt-4 sm:mt-6">
          <Grid
            card={card}
            selected={selected}
            near={nearSet}
            completed={completed}
            newLines={newLines}
            fullNew={fullNew}
            onActivate={activate}
            placeholderIndex={placeholderIndex}
            labelledBy={titleId}
          />
        </div>

        <div className="mt-3 min-h-7" aria-live="polite">
          {notice ? (
            <p key={notice.id} className="message-enter text-lg font-semibold">
              {notice.text}
            </p>
          ) : locked && featured !== null ? (
            <div className="flex flex-wrap items-baseline gap-x-3">
              <p key={featured} className="message-enter leading-snug">
                <span className="font-semibold">One box away:</span> {card.boxes[featured]!.text}
              </p>
              {near.length > 1 && (
                <button type="button" className="link text-sm text-muted" onClick={() => setNearPick((n) => n + 1)}>
                  Next ({(nearPick % near.length) + 1} of {near.length})
                </button>
              )}
            </div>
          ) : locked && full ? (
            <p className="font-semibold">Full card.</p>
          ) : null}
        </div>

        {saveFailed && (
          <p role="alert" className="mt-2 border-l-0 text-error">
            This browser isn't letting the card be saved, so changes will be lost when the page closes. Private browsing can
            cause this.
          </p>
        )}
      </div>

      <aside className="mt-6 lg:mt-[calc(clamp(64px,19vw,112px)*0.82+1.5rem)]">
        {locked ? (
          <div className="space-y-6">
            {selected !== null ? (
              <BoxPanel key={card.boxes[selected]?.id} card={card} index={selected} update={update} onClose={() => setSelected(null)} />
            ) : (
              <p className="text-muted">
                {card.boxes.some((b) => !b.free && isDone(b)) ? 'Tap a box to open it.' : 'Tap a goal when it\u2019s done.'}
              </p>
            )}
            <p className="text-sm text-muted">
              {swapsLeft(card) === 1 ? '1 swap left' : `${swapsLeft(card)} swaps left`} to replace an unfinished goal.
            </p>
          </div>
        ) : (
          <DraftPanel
            card={card}
            selected={selected ?? 0}
            onSelect={setSelected}
            update={update}
            inputRef={inputRef}
            onLocked={() => setSelected(null)}
          />
        )}
      </aside>
    </main>
  )
}
