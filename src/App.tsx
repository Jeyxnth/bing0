import { useEffect, useMemo, useRef, useState } from 'react'
import { Menu } from '@base-ui/react/menu'
import { APP_NAME, firstEmptyIndex, hasContent, isDone, swapsLeft, toggle, type Card } from './lib/card'
import { completedLines, describeLine, doneMask, isFull, nearBoxes, newlyCompleted, type Line } from './lib/bingo'
import { defaultYear, selectableYears } from './lib/year'
import { firebaseEnabled } from './lib/firebase'
import { useCard, type SaveState } from './useCard'
import { usePastYears } from './usePastYears'
import { deleteAccount } from './deleteAccount'
import { signIn, signOut, useAuth } from './useAuth'
import { useMoveLocalCards } from './useMoveLocalCards'
import { Grid } from './components/Grid'
import { DraftPanel } from './components/DraftPanel'
import { BoxPanel } from './components/BoxPanel'
import { ConflictDialog } from './components/ConflictDialog'
import { ConfirmDialog } from './components/ConfirmDialog'
import { SharePanel } from './components/SharePanel'
import { ViewBox } from './components/ViewBox'

type Notice = { kind: 'bingo' | 'full'; text: string; id: number }

export default function App() {
  const years = selectableYears()
  const [year, setYear] = useState(defaultYear)
  const auth = useAuth()
  const uid = auth.status === 'in' ? auth.user.uid : null
  const { state, update, remove, retry, setSharing } = useCard(year, uid)
  const moving = useMoveLocalCards(uid)
  const [signInError, setSignInError] = useState<string | null>(null)
  const [pastVersion, setPastVersion] = useState(0)
  const past = usePastYears(uid, auth.status !== 'loading' && moving.conflicts.length === 0, years[0]!, pastVersion)
  const isPast = year < years[0]!
  const [deleting, setDeleting] = useState<{ busy: boolean; error: string | null } | null>(null)

  return (
    <div className="mx-auto max-w-[1080px] px-4 pt-3 pb-20 sm:px-8 sm:pt-6">
      <header className="flex items-center justify-between gap-2">
        <p className="font-semibold">{APP_NAME}</p>
        <div className="flex items-center gap-2 sm:gap-6">
          <div role="group" aria-label="Year" className="flex">
            {years.map((y) => (
              <button key={y} type="button" className="choice" aria-pressed={y === year} onClick={() => setYear(y)}>
                {y}
              </button>
            ))}
          </div>
          {auth.status === 'out' && (
            <button
              type="button"
              className="link font-semibold"
              onClick={async () => setSignInError(await signIn())}
            >
              Sign in
            </button>
          )}
          {auth.status === 'in' && (
            <Menu.Root>
              <Menu.Trigger className="link font-semibold">Account</Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner sideOffset={4} align="end">
                  <Menu.Popup className="menu-popup">
                    <p className="px-4 pt-3 pb-2 text-sm text-muted">Signed in with Google</p>
                    <Menu.Item className="menu-item" onClick={() => void signOut()}>
                      Sign out
                    </Menu.Item>
                    <Menu.Item className="menu-item" onClick={() => setDeleting({ busy: false, error: null })}>
                      Delete account
                    </Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          )}
        </div>
      </header>

      {signInError && (
        <p role="alert" className="mt-2 text-error">
          {signInError}
        </p>
      )}
      {moving.failed && (
        <p role="alert" className="mt-2 text-error">
          Couldn't move the card from this device into your account. It's still saved here.{' '}
          <button type="button" className="link" onClick={() => void moving.retry()}>
            Try again
          </button>
        </p>
      )}

      {auth.status === 'loading' || state.status === 'loading' ? (
        <Loading offline={state.status === 'loading' && state.offline} />
      ) : state.status === 'load-error' ? (
        <main className="mt-10 max-w-md space-y-4">
          <h1 className="text-2xl font-bold">Couldn't load your {year} card.</h1>
          <p>Check your connection, then reload the page.</p>
          <button type="button" className="btn btn-solid" onClick={() => window.location.reload()}>
            Reload
          </button>
        </main>
      ) : state.status === 'corrupt' ? (
        <main className="mt-10 max-w-md space-y-4">
          <h1 className="text-2xl font-bold">The saved {year} card can't be read.</h1>
          <p>It may have been changed outside this site. Starting a new card replaces it.</p>
          <button type="button" className="btn btn-solid" onClick={remove}>
            Start a new {year} card
          </button>
        </main>
      ) : (
        <CardView
          key={`${uid}:${year}`}
          card={state.card}
          save={state.save}
          signedIn={!!uid}
          past={isPast}
          onRetry={retry}
          update={update}
          onSharing={setSharing}
          onDelete={() => {
            remove()
            setPastVersion((v) => v + 1)
            if (isPast) setYear(defaultYear())
          }}
        />
      )}

      {past.length > 0 && (
        <nav aria-labelledby="past-title" className="mt-14 border-t border-ink/20 pt-4">
          <h2 id="past-title" className="text-sm text-muted">
            Past cards
          </h2>
          <div className="mt-1 flex flex-wrap gap-x-1">
            {past.map((y) => (
              <button key={y} type="button" className="choice" aria-pressed={y === year} onClick={() => setYear(y)}>
                {y}
              </button>
            ))}
          </div>
        </nav>
      )}

      <ConfirmDialog
        open={deleting !== null}
        title="Delete your account?"
        confirmLabel={deleting?.busy ? 'Deleting…' : 'Delete account'}
        cancelLabel="Keep my account"
        destructive
        busy={deleting?.busy}
        error={deleting?.error}
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          setDeleting({ busy: true, error: null })
          const res = await deleteAccount()
          if (res.done) {
            window.location.assign('/')
            return
          }
          setDeleting({ busy: false, error: res.error })
        }}
      >
        <p>This deletes all your cards and turns off every shared link, then removes your sign-in. It can't be undone.</p>
        <p>Google will ask you to confirm it's you.</p>
      </ConfirmDialog>

      {moving.conflicts[0] && (
        <ConflictDialog conflict={moving.conflicts[0]} onResolve={(keep) => moving.resolve(moving.conflicts[0]!.year, keep)} />
      )}
    </div>
  )
}

function Loading({ offline }: { offline: boolean }) {
  return (
    <main className="mt-5 lg:mt-8" aria-busy="true">
      <div className="max-w-[600px]">
        <div className="h-[clamp(53px,15.6vw,92px)]" />
        <div className="card-grid mt-4 sm:mt-6 grid-cols-5 opacity-60" aria-hidden="true">
          {Array.from({ length: 25 }, (_, i) => (
            <div key={i} className="aspect-square bg-paper" />
          ))}
        </div>
        <p className="mt-3" role="status">
          {offline ? "You're offline. Your card will appear when you're back online." : 'Loading your card…'}
        </p>
      </div>
    </main>
  )
}

function SaveStatus({ save, signedIn, hasGoals, onRetry }: { save: SaveState; signedIn: boolean; hasGoals: boolean; onRetry: () => void }) {
  switch (save) {
    case 'local-failed':
      return (
        <p role="alert" className="text-error">
          This browser isn't letting the card be saved, so changes will be lost when the page closes. Private browsing can cause
          this.
        </p>
      )
    case 'error':
      return (
        <p role="alert" className="text-error">
          Couldn't save to your account.{' '}
          <button type="button" className="link" onClick={onRetry}>
            Try again
          </button>
        </p>
      )
    case 'offline':
      return <p className="text-muted">Offline. Changes are kept here and will sync when you're back online.</p>
    case 'saving':
      return <p className="text-muted">Saving…</p>
    case 'saved':
      return <p className="text-muted">{hasGoals ? 'Saved to your account.' : ''}</p>
    case 'local':
      if (!hasGoals) return null
      return (
        <p className="text-muted">
          {firebaseEnabled && !signedIn ? 'Saved on this device. Sign in to use it on your other devices.' : 'Saved on this device.'}
        </p>
      )
  }
}

function CardView({
  card,
  save,
  signedIn,
  past,
  onRetry,
  update,
  onSharing,
  onDelete,
}: {
  card: Card
  save: SaveState
  signedIn: boolean
  /** An earlier year's card: it opens but doesn't change. */
  past: boolean
  onRetry: () => void
  update: (fn: (c: Card) => Card) => void
  onSharing: (on: boolean) => void
  onDelete: () => void
}) {
  const locked = card.status === 'locked'
  const [selected, setSelected] = useState<number | null>(() => (locked || past ? null : Math.max(0, firstEmptyIndex(card))))
  const [confirmDelete, setConfirmDelete] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const done = useMemo(() => doneMask(card), [card])
  const completed = useMemo(() => (locked ? completedLines(card.size, done) : []), [locked, card.size, done])
  const near = useMemo(() => (locked && !past ? nearBoxes(card.size, done) : []), [locked, past, card.size, done])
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
    if (past) return
    if (!locked) {
      requestAnimationFrame(() => inputRef.current?.focus())
      return
    }
    const box = card.boxes[i]
    if (box && !box.free && box.kind === 'once') update((c) => toggle(c, i))
  }

  const titleId = 'card-title'
  const placeholderIndex = past ? -1 : firstEmptyIndex(card)
  const canDelete = locked || card.boxes.some(hasContent)
  const canShare = signedIn && firebaseEnabled

  return (
    <main className="mt-5 lg:mt-8 [&>div]:max-w-[600px] lg:grid lg:grid-cols-[minmax(0,600px)_minmax(280px,1fr)] lg:gap-14">
      <div>
        <h1 id={titleId} className="wide text-[clamp(64px,19vw,112px)] leading-[0.82] font-extrabold tracking-[-0.03em]">
          <span className="sr-only">{past ? 'Your past card for ' : locked ? 'Your card for ' : 'Your draft card for '}</span>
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
            readOnly={past}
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

        <div className="mt-2 min-h-6 text-sm" aria-live="polite">
          <SaveStatus save={save} signedIn={signedIn} hasGoals={card.boxes.some(hasContent)} onRetry={onRetry} />
        </div>
      </div>

      <aside className="mt-6 space-y-8 lg:mt-[calc(clamp(64px,19vw,112px)*0.82+1.5rem)]">
        {past ? (
          <div className="space-y-4">
            <p className="text-sm text-muted">A past card. View only.</p>
            {selected !== null && card.boxes[selected] ? (
              <ViewBox box={card.boxes[selected]} onClose={() => setSelected(null)} />
            ) : (
              <p className="text-muted">Tap a box to read it in full.</p>
            )}
          </div>
        ) : locked ? (
          <div className="space-y-6">
            {selected !== null ? (
              <BoxPanel
                key={card.boxes[selected]?.id}
                card={card}
                index={selected}
                update={update}
                canShare={canShare}
                onClose={() => setSelected(null)}
              />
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

        {locked && canShare && <SharePanel card={card} save={save} onSharing={onSharing} />}
        {locked && !past && firebaseEnabled && !signedIn && (
          <p className="text-sm text-muted">Sign in to share a view-only link to this card.</p>
        )}

        {canDelete && (
          <div>
            <button type="button" className="link text-sm text-muted" onClick={() => setConfirmDelete(true)}>
              Delete this card
            </button>
            <ConfirmDialog
              open={confirmDelete}
              title={`Delete your ${card.year} card?`}
              confirmLabel="Delete card"
              cancelLabel="Keep it"
              destructive
              onCancel={() => setConfirmDelete(false)}
              onConfirm={() => {
                setConfirmDelete(false)
                onDelete()
              }}
            >
              <p>
                All its goals are removed{card.shareId ? ' and the shared link stops working' : ''}. This can't be undone.
              </p>
            </ConfirmDialog>
          </div>
        )}
      </aside>
    </main>
  )
}
