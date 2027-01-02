import { useState } from 'react'
import type { Card } from '../lib/card'
import type { SaveState } from '../useCard'
import { ConfirmDialog } from './ConfirmDialog'

interface Props {
  card: Card
  save: SaveState
  onSharing: (on: boolean) => void
}

export function shareUrl(shareId: string): string {
  return `${window.location.origin}/s/${shareId}`
}

/** Turn the view-only link on or off. Shown for locked cards in an account. */
export function SharePanel({ card, save, onSharing }: Props) {
  const [copied, setCopied] = useState(false)
  const [confirmOff, setConfirmOff] = useState(false)
  const hidden = card.boxes.filter((b) => b.hidden && !b.free).length

  if (!card.shareId) {
    return (
      <section aria-labelledby="share-title" className="space-y-3">
        <h2 id="share-title" className="font-semibold">
          Sharing
        </h2>
        <p className="text-sm text-muted">Only you can see this card.</p>
        <button type="button" className="btn" onClick={() => onSharing(true)}>
          Create a view-only link
        </button>
      </section>
    )
  }

  const url = shareUrl(card.shareId)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      document.getElementById('share-url')?.focus()
    }
  }

  return (
    <section aria-labelledby="share-title" className="space-y-3">
      <h2 id="share-title" className="font-semibold">
        Sharing
      </h2>
      <div>
        <label htmlFor="share-url" className="text-sm text-muted">
          Anyone with this link can view the card. They can't change it.
        </label>
        <input
          id="share-url"
          readOnly
          value={url}
          onFocus={(e) => e.currentTarget.select()}
          className="mt-1 w-full border-b border-ink bg-transparent py-1 text-sm"
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" className="btn" onClick={() => void copy()}>
          Copy link
        </button>
        <button type="button" className="link text-sm" onClick={() => setConfirmOff(true)}>
          Stop sharing
        </button>
        <span className="text-sm text-muted" aria-live="polite">
          {copied ? 'Copied.' : ''}
        </span>
      </div>
      <p className="text-sm text-muted">
        {save === 'saving' || save === 'offline'
          ? 'The link works once this is saved.'
          : hidden === 0
            ? 'Open a box to hide its goal on the shared card.'
            : hidden === 1
              ? '1 goal is hidden on the shared card.'
              : `${hidden} goals are hidden on the shared card.`}
      </p>
      <ConfirmDialog
        open={confirmOff}
        title="Stop sharing?"
        confirmLabel="Stop sharing"
        cancelLabel="Keep sharing"
        onCancel={() => setConfirmOff(false)}
        onConfirm={() => {
          setConfirmOff(false)
          onSharing(false)
        }}
      >
        <p>The link stops working. If you share again, you'll get a new link.</p>
      </ConfirmDialog>
    </section>
  )
}
