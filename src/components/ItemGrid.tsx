import { useState } from 'react'
import { type Item } from '../data'
import { ItemIcon } from '../quiz'

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

/** All options as an icon grid with live search. Enter picks when one match is left. */
export function ItemGrid(props: {
  options: Item[]
  onPick: (item: Item) => void
  /** Already answered correctly this round: shown but not clickable. */
  guessed: Set<string>
  /** Set once answered, to highlight the result. */
  answer?: { correct: Item; chosen: Item | null }
}) {
  const [query, setQuery] = useState('')
  const q = norm(query)
  const visible = props.options.filter((o) => norm(o.name).includes(q))
  const pickable = visible.filter((o) => !props.guessed.has(o.apiName))
  const answered = !!props.answer

  const ring = (o: Item) => {
    if (o.apiName === props.answer?.correct.apiName) return 'ring-2 ring-emerald-400'
    if (o.apiName === props.answer?.chosen?.apiName) return 'ring-2 ring-rose-400'
    return ''
  }

  return (
    <div className="space-y-3">
      <input
        autoFocus
        value={query}
        disabled={answered}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && pickable.length === 1 && props.onPick(pickable[0])}
        placeholder="Search…"
        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 outline-none focus:border-sky-500 disabled:opacity-60"
      />
      <div className="flex flex-wrap gap-1.5">
        {visible.map((o) => {
          const guessed = props.guessed.has(o.apiName)
          return (
            <button
              key={o.apiName}
              disabled={answered || guessed}
              onClick={() => props.onPick(o)}
              className={`rounded-lg p-0.5 enabled:hover:bg-slate-700 ${guessed ? 'opacity-25 grayscale' : ''} ${ring(o)}`}
            >
              <ItemIcon item={o} size="size-11" tooltip />
            </button>
          )
        })}
        {!visible.length && <p className="text-sm text-slate-400">No items match “{query}”.</p>}
      </div>
    </div>
  )
}
