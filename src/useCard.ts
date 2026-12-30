import { useCallback, useEffect, useRef, useState } from 'react'
import { createCard, type Card } from './lib/card'
import { loadLocal, removeLocal, saveLocal } from './lib/storage'
import { removeCard, watchCard, writeCard } from './lib/remote'

export type SaveState =
  | 'local' // saved in this browser
  | 'local-failed' // the browser refused to store it
  | 'saved' // in the account
  | 'saving'
  | 'offline' // queued until the connection returns
  | 'error'

export type CardState =
  | { status: 'loading'; offline: boolean }
  | { status: 'ready'; card: Card; save: SaveState }
  | { status: 'corrupt' }
  | { status: 'load-error' }

type Update = (fn: (card: Card) => Card) => void

const WRITE_DELAY = 600

function useOnline() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}

function localInitial(year: number): CardState {
  const res = loadLocal(year)
  if (res.status === 'corrupt') return { status: 'corrupt' }
  if (res.status === 'unavailable') return { status: 'ready', card: createCard(year), save: 'local-failed' }
  return { status: 'ready', card: res.card ?? createCard(year), save: 'local' }
}

/** A year's card: from localStorage when signed out, from Firestore when signed in. */
export function useCard(year: number, uid: string | null): { state: CardState; update: Update; reset: () => void; retry: () => void } {
  const online = useOnline()
  const [state, setState] = useState<CardState>(() => (uid ? { status: 'loading', offline: !online } : localInitial(year)))
  const key = `${uid ?? 'local'}:${year}`
  const [shownKey, setShownKey] = useState(key)
  let current = state
  if (shownKey !== key) {
    current = uid ? { status: 'loading', offline: !online } : localInitial(year)
    setShownKey(key)
    setState(current)
  }

  // Remote bookkeeping: the newest card, whether it has unwritten edits, and the write timer.
  const latest = useRef<Card | null>(null)
  const dirty = useRef(false)
  const timer = useRef<number | null>(null)

  const flush = useCallback(() => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
    const card = latest.current
    if (!uid || !card || !dirty.current) return
    dirty.current = false
    writeCard(uid, card).catch(() => {
      setState((s) => (s.status === 'ready' ? { ...s, save: 'error' } : s))
    })
  }, [uid])

  useEffect(() => {
    if (!uid) return
    latest.current = null
    dirty.current = false
    const stop = watchCard(
      uid,
      year,
      (snap) => {
        if (dirty.current) return // keep what is being typed; the write will follow
        if (snap.status === 'corrupt') return setState({ status: 'corrupt' })
        if (snap.status === 'missing') {
          // A miss from the offline cache may be wrong; wait for the server before offering a blank card.
          if (snap.fromCache) return setState((s) => (s.status === 'ready' ? s : { status: 'loading', offline: !navigator.onLine }))
          const card = createCard(year)
          latest.current = card
          return setState({ status: 'ready', card, save: 'saved' })
        }
        latest.current = snap.card
        setState({ status: 'ready', card: snap.card, save: snap.pending ? (navigator.onLine ? 'saving' : 'offline') : 'saved' })
      },
      () => setState({ status: 'load-error' }),
    )
    const onHide = () => flush()
    window.addEventListener('pagehide', onHide)
    return () => {
      flush()
      window.removeEventListener('pagehide', onHide)
      stop()
    }
  }, [uid, year, flush])

  // Show "offline" or "saving" correctly when the connection changes mid-save.
  useEffect(() => {
    setState((s) => {
      if (s.status === 'loading') return { ...s, offline: !online }
      if (s.status !== 'ready') return s
      if (!online && s.save === 'saving') return { ...s, save: 'offline' }
      if (online && s.save === 'offline') return { ...s, save: 'saving' }
      return s
    })
  }, [online])

  const update = useCallback<Update>(
    (fn) => {
      setState((s) => {
        if (s.status !== 'ready') return s
        const next = fn(s.card)
        if (next === s.card) return s
        if (!uid) {
          const ok = saveLocal(next)
          return { status: 'ready', card: next, save: ok ? 'local' : 'local-failed' }
        }
        latest.current = next
        dirty.current = true
        if (timer.current !== null) window.clearTimeout(timer.current)
        timer.current = window.setTimeout(flush, WRITE_DELAY)
        return { status: 'ready', card: next, save: navigator.onLine ? 'saving' : 'offline' }
      })
    },
    [uid, flush],
  )

  const reset = useCallback(() => {
    const fresh = createCard(year)
    if (uid) {
      latest.current = fresh
      dirty.current = false
      removeCard(uid, year).catch(() => setState({ status: 'ready', card: fresh, save: 'error' }))
      setState({ status: 'ready', card: fresh, save: 'saved' })
    } else {
      removeLocal(year)
      setState({ status: 'ready', card: fresh, save: 'local' })
    }
  }, [uid, year])

  const retry = useCallback(() => {
    if (!uid || !latest.current) return
    dirty.current = true
    setState((s) => (s.status === 'ready' ? { ...s, save: 'saving' } : s))
    flush()
  }, [uid, flush])

  // Pick up edits made in another tab while signed out.
  useEffect(() => {
    if (uid) return
    const onStorage = (e: StorageEvent) => {
      if (e.key?.endsWith(`:${year}`)) setState(localInitial(year))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [uid, year])

  return { state: current, update, reset, retry }
}
