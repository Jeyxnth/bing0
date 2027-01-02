import { AlertDialog } from '@base-ui/react/alert-dialog'
import type { ReactNode } from 'react'

interface Props {
  open: boolean
  title: string
  children: ReactNode
  confirmLabel: string
  cancelLabel: string
  destructive?: boolean
  /** While the action runs: buttons are disabled and the dialog stays open. */
  busy?: boolean
  /** Shown when the action failed; the dialog stays open so it can be tried again. */
  error?: string | null
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel, destructive, busy, error, onConfirm, onCancel }: Props) {
  return (
    <AlertDialog.Root open={open} onOpenChange={(o) => !o && !busy && onCancel()}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="dialog-backdrop" />
        <AlertDialog.Popup className="dialog-popup">
          <AlertDialog.Title className="text-xl font-bold leading-tight">{title}</AlertDialog.Title>
          <AlertDialog.Description render={<div />} className="mt-3 space-y-2 text-base leading-snug">
            {children}
          </AlertDialog.Description>
          {error && (
            <p role="alert" className="mt-3 text-error">
              {error}
            </p>
          )}
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <AlertDialog.Close className="btn" disabled={busy}>
              {cancelLabel}
            </AlertDialog.Close>
            <button
              type="button"
              className={destructive ? 'btn border-error bg-error text-paper' : 'btn btn-solid'}
              disabled={busy}
              aria-busy={busy || undefined}
              onClick={onConfirm}
            >
              {confirmLabel}
            </button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
