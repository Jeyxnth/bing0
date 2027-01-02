import { useEffect, useState } from 'react'
import { localYears } from './lib/storage'
import { listYears } from './lib/remote'

/** Years before `before` that have a saved card, newest first. `version` re-reads after a delete. */
export function usePastYears(uid: string | null, ready: boolean, before: number, version: number): number[] {
  const [years, setYears] = useState<number[]>([])
  useEffect(() => {
    if (!ready) return
    let live = true
    if (!uid) {
      setYears(localYears().filter((y) => y < before))
      return
    }
    listYears(uid)
      .then((all) => live && setYears(all.filter((y) => y < before)))
      .catch(() => live && setYears([]))
    return () => {
      live = false
    }
  }, [uid, ready, before, version])
  return years
}
