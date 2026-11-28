import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { STAT_LABELS, cleanText, icon, itemByApi, type Item, type Modes, type Stats } from './data'

const shuffle = <T,>(arr: T[]) => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export interface Miss {
  item: Item
  chosen: Item | null
}

/** Goes through every item of `pool` once in random order, tracking misses. */
export function useQuiz(pool: Item[]) {
  const [deck, setDeck] = useState(() => shuffle(pool))
  const [index, setIndex] = useState(0)
  const [result, setResult] = useState<boolean | null>(null)
  const [chosen, setChosen] = useState<Item | null>(null)
  const [misses, setMisses] = useState<Miss[]>([])
  const current = deck[index]

  const answer = (choice: Item | null, ok: boolean) => {
    if (result !== null) return
    setResult(ok)
    setChosen(choice)
    if (!ok) setMisses((m) => [...m, { item: current, chosen: choice }])
  }
  const next = () => {
    setIndex((i) => i + 1)
    setResult(null)
    setChosen(null)
  }
  const restart = (items: Item[] = pool) => {
    setDeck(shuffle(items))
    setIndex(0)
    setResult(null)
    setChosen(null)
    setMisses([])
  }

  const answered = index + (result === null ? 0 : 1)
  const missed = new Set(misses.map((m) => m.item.apiName))
  // Items from earlier questions this round that were answered correctly.
  const guessed = new Set(deck.slice(0, index).filter((i) => !missed.has(i.apiName)).map((i) => i.apiName))
  return {
    deck, index, current, result, chosen, misses, guessed, answer, next, restart,
    done: index >= deck.length,
    correct: answered - misses.length,
  }
}
export type Quiz = ReturnType<typeof useQuiz>

/** Segmented mode toggle; remounts the quiz (fresh round) when the mode changes. */
export function ModeSwitch({ modes, children }: { modes: Modes; children: (pool: Item[]) => ReactNode }) {
  const names = Object.keys(modes)
  const [mode, setMode] = useState(names[0])
  return (
    <div className="space-y-5">
      <div className="inline-flex rounded-lg bg-slate-800 p-1 text-sm">
        {names.map((n) => (
          <button
            key={n}
            onClick={() => setMode(n)}
            className={`rounded-md px-3 py-1 ${mode === n ? 'bg-slate-600' : 'text-slate-400 hover:text-slate-100'}`}
          >
            {n} <span className="text-xs text-slate-400">{modes[n].length}</span>
          </button>
        ))}
      </div>
      <Fragment key={mode}>{children(modes[mode])}</Fragment>
    </div>
  )
}

export function ItemIcon({ item, size = 'size-10', tooltip }: { item: Item; size?: string; tooltip?: boolean }) {
  const img = <img src={icon('items', item.apiName)} alt={item.name} title={tooltip ? undefined : item.name} className={`${size} rounded`} />
  if (!tooltip) return img
  return (
    <span className="group relative inline-flex">
      {img}
      <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1 -translate-x-1/2 whitespace-nowrap rounded bg-black px-2 py-0.5 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100">
        {item.name}
      </span>
    </span>
  )
}

export function StatList({ stats, className = '' }: { stats: Stats | null; className?: string }) {
  const entries = Object.entries(stats ?? {})
  if (!entries.length) return null
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-1 ${className}`}>
      {entries.map(([k, v]) => (
        <li key={k} title={STAT_LABELS[k] ?? k} className="flex items-center gap-1.5">
          <img src={`${import.meta.env.BASE_URL}stats/${k}.png`} alt={STAT_LABELS[k] ?? k} className="size-[1.25em]" />
          <span className="font-semibold">+{v}</span>
        </li>
      ))}
    </ul>
  )
}

export function Recipe({ item, size = 'size-8' }: { item: Item; size?: string }) {
  return (
    <div className="flex items-center gap-2 text-slate-400">
      {item.composition.map((c, i) => (
        <Fragment key={i}>
          {i > 0 && '+'}
          <ItemIcon item={itemByApi.get(c)!} size={size} tooltip />
        </Fragment>
      ))}
    </div>
  )
}

/** Full info about an item: icon, name, description, stats, recipe. */
export function ItemCard({ item, label }: { item: Item; label?: string }) {
  return (
    <div className="space-y-2 rounded-lg bg-slate-900/80 p-3">
      {label && <div className="text-xs uppercase tracking-wide text-slate-400">{label}</div>}
      <div className="flex items-center gap-3">
        <ItemIcon item={item} size="size-12" />
        <div className="font-semibold">{item.name}</div>
      </div>
      {item.description && <p className="whitespace-pre-line text-sm text-slate-300">{cleanText(item.description)}</p>}
      <StatList stats={item.stats} className="text-sm" />
      {item.composition.length > 0 && <Recipe item={item} />}
    </div>
  )
}

/** Correct answer card, plus the user's pick next to it when wrong. */
function Comparison({ item, chosen, wrong }: { item: Item; chosen: Item | null; wrong: boolean }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <ItemCard item={item} label={wrong ? 'Correct answer' : undefined} />
      {wrong && chosen && <ItemCard item={chosen} label="Your pick" />}
    </div>
  )
}

/** Common layout: progress, prompt, answer area, feedback and "Next" (also on Enter). */
export function QuizShell(props: { title: string; quiz: Quiz; prompt: ReactNode; answer: ReactNode }) {
  const { result, next, chosen, current, index, deck, correct, misses } = props.quiz

  useEffect(() => {
    if (result === null) return
    const onKey = (e: KeyboardEvent) => e.key === 'Enter' && next()
    // Defer so the Enter that submitted the answer doesn't also skip ahead.
    const t = setTimeout(() => window.addEventListener('keydown', onKey))
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', onKey)
    }
  }, [result, next])

  return (
    <section className="space-y-5">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-lg font-semibold">{props.title}</h2>
        <span className="shrink-0 text-sm text-slate-400">
          {index + 1} / {deck.length} · <span className="text-emerald-400">✓ {correct}</span>{' '}
          <span className="text-rose-400">✗ {misses.length}</span>
        </span>
      </div>
      <div className="rounded-lg bg-slate-900 p-5">{props.prompt}</div>
      {props.answer}
      {result !== null && (
        <div className={`space-y-3 rounded-lg p-4 ${result ? 'bg-emerald-900/40' : 'bg-rose-900/40'}`}>
          <div className="font-semibold">{result ? 'Correct!' : 'Wrong'}</div>
          <Comparison item={current} chosen={chosen} wrong={!result} />
          <button onClick={next} className="rounded bg-slate-700 px-4 py-1.5 hover:bg-slate-600">
            {index + 1 < deck.length ? 'Next ⏎' : 'See results ⏎'}
          </button>
        </div>
      )}
    </section>
  )
}

/** End-of-round screen with the missed items to review. */
export function QuizSummary({ quiz }: { quiz: Quiz }) {
  const { misses, deck } = quiz
  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">Round complete</h2>
        <p className="text-slate-400">
          {deck.length - misses.length} / {deck.length} correct
        </p>
      </div>
      <div className="flex gap-2">
        {misses.length > 0 && (
          <button onClick={() => quiz.restart(misses.map((m) => m.item))} className="rounded bg-sky-600 px-4 py-1.5 hover:bg-sky-500">
            Retry missed ({misses.length})
          </button>
        )}
        <button onClick={() => quiz.restart()} className="rounded bg-slate-700 px-4 py-1.5 hover:bg-slate-600">
          Restart all
        </button>
      </div>
      {misses.length > 0 && (
        <div className="space-y-4">
          <h3 className="font-semibold">Review</h3>
          {misses.map((m) => (
            <div key={m.item.apiName} className="rounded-lg bg-rose-900/20 p-3">
              <Comparison item={m.item} chosen={m.chosen} wrong />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
