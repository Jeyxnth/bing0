import { useCallback, useEffect, useState } from 'react'
import { createCard, type Card } from './lib/card'
import { loadLocal, removeLocal, saveLocal } from './lib/storage'

export type LocalState =
  | { status: 'ready'; card: Card; saveFailed: boolean }
  | { status: 'corrupt' }

function initial(year: number): LocalState {
  const res = loadLocal(year)
  if (res.status === 'corrupt') return { status: 'corrupt' }
  if (res.status === 'unavailable') return { status: 'ready', card: createCard(year), saveFailed: true }
  return { status: 'ready', card: res.card ?? createCard(year), saveFailed: false }
}

/** One card per year, kept in localStorage. Saves on every change. */
export function useLocalCard(year: number) {
  const [state, setState] = useState<{ year: number; value: LocalState }>(() => ({ year, value: initial(year) }))

  // Switching years reloads that year's card.
  let current = state
  if (state.year !== year) {
    current = { year, value: initial(year) }
    setState(current)
  }

  const update = useCallback((fn: (card: Card) => Card) => {
    setState((s) => {
      if (s.value.status !== 'ready') return s
      const next = fn(s.value.card)
      if (next === s.value.card) return s
      const ok = saveLocal(next)
      return { ...s, value: { status: 'ready', card: next, saveFailed: !ok } }
    })
  }, [])

  const reset = useCallback(() => {
    removeLocal(year)
    setState({ year, value: { status: 'ready', card: createCard(year), saveFailed: false } })
  }, [year])

  // Pick up edits made in another tab.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key?.endsWith(`:${year}`)) setState({ year, value: initial(year) })
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [year])

  return { state: current.value, update, reset }
}
