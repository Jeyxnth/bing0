import { useCallback, useEffect, useState } from 'react'
import { getDocFromServer } from 'firebase/firestore'
import { hasContent, type Card } from './lib/card'
import { loadLocal, localYears, removeLocal } from './lib/storage'
import { cardPath, replaceCard, saveCard } from './lib/remote'
import { fromDoc } from './lib/cardDoc'

export interface Conflict {
  year: number
  local: Card
  remote: Card
}

function worthKeeping(card: Card): boolean {
  return card.status === 'locked' || card.boxes.some(hasContent)
}

/**
 * After sign-in, move cards saved on this device into the account.
 * A year the account already has a card for is never overwritten: it becomes a conflict for the user to settle.
 */
export function useMoveLocalCards(uid: string | null) {
  const [conflicts, setConflicts] = useState<Conflict[]>([])
  const [failed, setFailed] = useState(false)

  const run = useCallback(async () => {
    if (!uid) return
    setFailed(false)
    const found: Conflict[] = []
    try {
      for (const year of localYears()) {
        const res = loadLocal(year)
        if (res.status !== 'ok' || !res.card) continue
        const local = res.card
        if (!worthKeeping(local)) {
          removeLocal(year)
          continue
        }
        // Ask the server, not the offline cache, so a card on another device is never missed.
        const snap = await getDocFromServer(cardPath(uid, year))
        const remote = snap.exists() ? fromDoc(snap.data()) : null
        if (!snap.exists()) {
          await saveCard(uid, { ...local, shareId: null })
          removeLocal(year)
        } else if (remote) {
          found.push({ year, local, remote })
        }
      }
      setConflicts(found)
    } catch {
      setFailed(true)
    }
  }, [uid])

  useEffect(() => {
    void run()
    const again = () => void run()
    window.addEventListener('online', again)
    return () => window.removeEventListener('online', again)
  }, [run])

  const resolve = useCallback(
    async (year: number, keep: 'local' | 'remote') => {
      const c = conflicts.find((x) => x.year === year)
      if (!c || !uid) return
      if (keep === 'local') await replaceCard(uid, c.local, c.remote)
      removeLocal(year)
      setConflicts((all) => all.filter((x) => x.year !== year))
    },
    [conflicts, uid],
  )

  return { conflicts, resolve, failed, retry: run }
}
