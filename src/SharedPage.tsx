import { useEffect, useMemo, useState } from 'react'
import { APP_NAME, type Card } from './lib/card'
import { completedLines, doneMask } from './lib/bingo'
import { isShareId } from './lib/share'
import { firebaseEnabled } from './lib/firebase'
import { readShared } from './lib/remote'
import { Grid } from './components/Grid'
import { ViewBox } from './components/ViewBox'

type State = { status: 'loading' } | { status: 'ok'; card: Card } | { status: 'missing' } | { status: 'offline' } | { status: 'error' }

/** The view-only page behind a shared link. Shows the card and nothing about its owner. */
export function SharedPage({ shareId }: { shareId: string }) {
  const valid = firebaseEnabled && isShareId(shareId)
  const [state, setState] = useState<State>(valid ? { status: 'loading' } : { status: 'missing' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!valid) return
    let live = true
    setState({ status: 'loading' })
    void readShared(shareId).then((r) => live && setState(r))
    return () => {
      live = false
    }
  }, [shareId, valid, attempt])

  useEffect(() => {
    if (state.status !== 'offline') return
    const again = () => setAttempt((n) => n + 1)
    window.addEventListener('online', again)
    return () => window.removeEventListener('online', again)
  }, [state.status])

  useEffect(() => {
    document.title = state.status === 'ok' ? `${state.card.year} card · ${APP_NAME}` : APP_NAME
  }, [state])

  return (
    <div className="mx-auto max-w-[1080px] px-4 pt-3 pb-20 sm:px-8 sm:pt-6">
      <header className="flex items-center justify-between gap-2">
        <a href="/" className="font-semibold no-underline">
          {APP_NAME}
        </a>
      </header>
      {state.status === 'ok' ? (
        <SharedCard card={state.card} />
      ) : (
        <main className="mt-10 max-w-md space-y-4" aria-busy={state.status === 'loading'}>
          {state.status === 'loading' && <p role="status">Loading the card…</p>}
          {state.status === 'missing' && (
            <>
              <h1 className="text-2xl font-bold">This link doesn't work.</h1>
              <p>It may have been typed wrong, or the person who shared it has turned sharing off.</p>
              <a className="link" href="/">
                Make your own card
              </a>
            </>
          )}
          {state.status === 'offline' && (
            <>
              <h1 className="text-2xl font-bold">You're offline.</h1>
              <p>The card will load when you're back online.</p>
            </>
          )}
          {state.status === 'error' && (
            <>
              <h1 className="text-2xl font-bold">Couldn't load this card.</h1>
              <button type="button" className="btn btn-solid" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </button>
            </>
          )}
        </main>
      )}
    </div>
  )
}

function SharedCard({ card }: { card: Card }) {
  const [selected, setSelected] = useState<number | null>(null)
  const done = useMemo(() => doneMask(card), [card])
  const completed = useMemo(() => completedLines(card.size, done), [card.size, done])
  const box = selected !== null ? card.boxes[selected] : undefined
  const bingos = completed.length
  return (
    <main className="mt-5 lg:mt-8 [&>div]:max-w-[600px] lg:grid lg:grid-cols-[minmax(0,600px)_minmax(280px,1fr)] lg:gap-14">
      <div>
        <h1 id="shared-title" className="wide text-[clamp(64px,19vw,112px)] leading-[0.82] font-extrabold tracking-[-0.03em]">
          <span className="sr-only">Shared card for </span>
          {card.year}
        </h1>
        <p className="mt-2 text-muted">A shared card. View only.</p>
        <div className="mt-4 sm:mt-6">
          <Grid
            card={card}
            selected={selected}
            near={new Set()}
            completed={completed}
            newLines={new Set()}
            fullNew={false}
            onActivate={setSelected}
            placeholderIndex={-1}
            labelledBy="shared-title"
            readOnly
          />
        </div>
        <p className="mt-3">{bingos === 0 ? 'No lines finished yet.' : bingos === 1 ? '1 line finished.' : `${bingos} lines finished.`}</p>
      </div>
      <aside className="mt-6 lg:mt-[calc(clamp(64px,19vw,112px)*0.82+1.5rem)]">
        {box ? <ViewBox box={box} onClose={() => setSelected(null)} /> : <p className="text-muted">Tap a box to read it in full.</p>}
      </aside>
    </main>
  )
}
