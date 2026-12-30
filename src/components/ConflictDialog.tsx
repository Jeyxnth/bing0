import { useState } from 'react'
import { AlertDialog } from '@base-ui/react/alert-dialog'
import { hasContent, isDone, type Card } from '../lib/card'
import type { Conflict } from '../useMoveLocalCards'

function summary(card: Card): string {
  const goals = card.boxes.filter(hasContent).length
  const size = `${card.size}×${card.size}`
  if (card.status === 'draft') return `${size}, not started, ${goals} ${goals === 1 ? 'goal' : 'goals'} written`
  const done = card.boxes.filter((b) => !b.free && isDone(b)).length
  return `${size}, started, ${done} of ${goals} done`
}

function edited(card: Card): string {
  const d = new Date(card.updatedAt)
  return Number.isNaN(d.getTime()) ? '' : `Last changed ${d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`
}

/** Shown when this device and the account both have a card for the same year. Nothing is replaced until the user picks. */
export function ConflictDialog({ conflict, onResolve }: { conflict: Conflict; onResolve: (keep: 'local' | 'remote') => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const pick = async (keep: 'local' | 'remote') => {
    setBusy(true)
    setError(false)
    try {
      await onResolve(keep)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }
  const options = [
    { keep: 'local' as const, title: 'The card on this device', card: conflict.local },
    { keep: 'remote' as const, title: 'The card in your account', card: conflict.remote },
  ]
  return (
    <AlertDialog.Root open>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="dialog-backdrop" />
        <AlertDialog.Popup className="dialog-popup">
          <AlertDialog.Title className="text-xl leading-tight font-bold">Two {conflict.year} cards</AlertDialog.Title>
          <AlertDialog.Description className="mt-3 leading-snug">
            Your account already has a {conflict.year} card. Choose which one to keep. The other is deleted.
          </AlertDialog.Description>
          <div className="mt-5 space-y-3">
            {options.map((o) => (
              <button
                key={o.keep}
                type="button"
                disabled={busy}
                className="btn block h-auto w-full px-4 py-3 text-left"
                onClick={() => void pick(o.keep)}
              >
                <span className="block">Keep {o.title.toLowerCase()}</span>
                <span className="block text-sm font-normal text-muted">{summary(o.card)}</span>
                <span className="block text-sm font-normal text-muted">{edited(o.card)}</span>
              </button>
            ))}
          </div>
          {error && (
            <p role="alert" className="mt-3 text-error">
              Couldn't save that choice. Check your connection and try again.
            </p>
          )}
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
