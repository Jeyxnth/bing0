import { isDone, type Box } from '../lib/card'

/** An opened box that can't be changed: on a shared page or a past card. */
export function ViewBox({ box, onClose }: { box: Box; onClose: () => void }) {
  const done = isDone(box)
  if (box.free) {
    return (
      <section aria-label="Opened box" className="space-y-2">
        <p className="text-lg font-semibold">Free box</p>
        <p className="text-muted">It counts as done in every line it's part of.</p>
      </section>
    )
  }
  const hiddenHere = box.hidden && !box.text
  return (
    <section aria-label="Opened box" className="space-y-3">
      <p className="text-lg leading-snug font-semibold break-words">{hiddenHere ? 'Hidden goal' : box.text || 'No goal written'}</p>
      {hiddenHere && <p className="text-muted">This goal isn't shown on the shared card.</p>}
      <p>
        {box.kind === 'count' && !hiddenHere && <span className="font-semibold tabular-nums">{`${box.progress}/${box.target} · `}</span>}
        {done ? 'Done' : 'Not done'}
      </p>
      <button type="button" className="link text-sm text-muted" onClick={onClose}>
        Close
      </button>
    </section>
  )
}
