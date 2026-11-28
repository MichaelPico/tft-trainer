import { useState } from 'react'
import { type Entity } from '../data'
import { Icon } from '../ui'

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

export type Mark = 'correct' | 'wrong' | 'selected' | undefined
const RING: Record<string, string> = {
  correct: 'ring-2 ring-emerald-400',
  wrong: 'ring-2 ring-rose-400',
  selected: 'ring-2 ring-sky-400 bg-sky-950',
}

/**
 * All options as an icon grid with live search.
 * Enter with exactly one match clicks it; Enter with an empty search calls `onEnter`.
 */
export function EntityGrid(props: {
  options: Entity[]
  onClick: (e: Entity) => void
  onEnter?: () => void
  /** Shown greyed out and not clickable (e.g. already guessed this round). */
  guessed?: Set<string>
  mark?: (e: Entity) => Mark
  disabled?: boolean
  /** Optional sections, in order (e.g. origins, then classes). Options matching none go last. */
  groups?: Group[]
}) {
  const [query, setQuery] = useState('')
  const q = norm(query)
  const visible = props.options.filter((o) => norm(o.name).includes(q))
  const isGuessed = (o: Entity) => !!props.guessed?.has(o.apiName)
  const pickable = visible.filter((o) => !isGuessed(o))

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter') return
    if (q && pickable.length === 1) {
      props.onClick(pickable[0])
      setQuery('')
    } else if (!q) props.onEnter?.()
  }

  return (
    <div className="space-y-3">
      <input
        autoFocus
        value={query}
        disabled={props.disabled}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder="Search…"
        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 outline-none focus:border-sky-500 disabled:opacity-60"
      />
      {sections(visible, props.groups).map(({ label, list }) => (
        <div key={label} className="space-y-1">
          {label && <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>}
          <div className="flex flex-wrap gap-1.5">
            {list.map((o) => (
              <button
                key={o.apiName}
                disabled={props.disabled || isGuessed(o)}
                onClick={() => props.onClick(o)}
                className={`rounded-lg p-1 enabled:hover:bg-slate-700 ${isGuessed(o) ? 'opacity-25 grayscale' : ''} ${RING[props.mark?.(o) ?? ''] ?? ''}`}
              >
                <Icon e={o} size="size-11" tooltip />
              </button>
            ))}
          </div>
        </div>
      ))}
      {!visible.length && <p className="text-sm text-slate-400">Nothing matches “{query}”.</p>}
    </div>
  )
}

export type Group = { label: string; test: (e: Entity) => boolean }

/** Splits options into the given groups (empty ones dropped); no groups = one unlabeled section. */
function sections(list: Entity[], groups?: Group[]) {
  if (!groups) return [{ label: '', list }]
  const out = groups.map((g) => ({ label: g.label, list: list.filter(g.test) }))
  out.push({ label: 'Other', list: list.filter((e) => !groups.some((g) => g.test(e))) })
  return out.filter((s) => s.list.length)
}

/** Trait sections: origins, classes, unique. */
export const TRAIT_GROUPS: Group[] = [
  { label: 'Origins', test: (e) => e.kind === 'traits' && e.type === 'origin' },
  { label: 'Classes', test: (e) => e.kind === 'traits' && e.type === 'class' },
  { label: 'Unique', test: (e) => e.kind === 'traits' && e.type === 'unique' },
]
