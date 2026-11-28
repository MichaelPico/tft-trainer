import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { type Entity, type Modes } from './data'
import { isWeak, recordAnswer, useProgress } from './progress'
import { EntityCard, Icon } from './ui'

const shuffle = <T,>(arr: T[]) => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export interface Miss {
  item: Entity
  chosen: Entity[]
}

/** Which quiz is running, so answers are saved under the right key. */
const QuizKey = createContext('')

/** Goes through every entry of `pool` once in random order, tracking misses. */
export function useQuiz<T extends Entity>(pool: T[]) {
  const quizKey = useContext(QuizKey)
  const [deck, setDeck] = useState(() => shuffle(pool))
  const [index, setIndex] = useState(0)
  const [result, setResult] = useState<boolean | null>(null)
  const [chosen, setChosen] = useState<Entity[]>([])
  const [misses, setMisses] = useState<Miss[]>([])
  const current = deck[index]

  const answer = (choice: Entity[], ok: boolean) => {
    if (result !== null) return
    setResult(ok)
    setChosen(choice)
    if (!ok) setMisses((m) => [...m, { item: current, chosen: choice }])
    if (quizKey) recordAnswer(quizKey, current.apiName, ok)
  }
  const next = () => {
    setIndex((i) => i + 1)
    setResult(null)
    setChosen([])
  }
  const restart = (entries: Entity[] = pool) => {
    setDeck(shuffle(entries as T[]))
    setIndex(0)
    setResult(null)
    setChosen([])
    setMisses([])
  }

  const answered = index + (result === null ? 0 : 1)
  const missed = new Set(misses.map((m) => m.item.apiName))
  // Entries from earlier questions this round that were answered correctly.
  const guessed = new Set(deck.slice(0, index).filter((i) => !missed.has(i.apiName)).map((i) => i.apiName))
  return {
    deck, index, current, result, chosen, misses, guessed, answer, next, restart,
    done: index >= deck.length,
    correct: answered - misses.length,
  }
}
export type Quiz = ReturnType<typeof useQuiz>

/**
 * Mode toggle + a "Weak" mode with the entries you got wrong before.
 * Children get the round's pool and the answer options of the same kind
 * (in Weak mode, the options are every mode's entries, so the grid doesn't give it away).
 */
export function ModeSwitch(props: { quizKey: string; modes: Modes; children: (pool: Entity[], options: Entity[]) => ReactNode }) {
  const progress = useProgress()
  const all = [...new Map(Object.values(props.modes).flat().map((e) => [e.apiName, e])).values()]
  const weakNow = all.filter((e) => isWeak(progress, props.quizKey, e.apiName))

  const names = Object.keys(props.modes)
  const [mode, setMode] = useState(names[0])
  // Weak pool is frozen when picked, so it doesn't shrink mid-round.
  const [weakPool, setWeakPool] = useState<Entity[]>([])
  const [round, setRound] = useState(0)
  const choose = (m: string) => {
    if (m === 'Weak') setWeakPool(weakNow)
    setMode(m)
    setRound((r) => r + 1)
  }

  const pool = mode === 'Weak' ? weakPool : props.modes[mode]
  const options = mode === 'Weak' ? all : pool
  const btn = (n: string, count: number, label = n) => (
    <button
      key={n}
      disabled={!count}
      onClick={() => choose(n)}
      className={`rounded-md px-3 py-1 disabled:opacity-40 ${mode === n ? 'bg-slate-600' : 'text-slate-400 enabled:hover:text-slate-100'}`}
    >
      {label} <span className="text-xs text-slate-400">{count}</span>
    </button>
  )

  return (
    <QuizKey.Provider value={props.quizKey}>
      <div className="space-y-5">
        <div className="flex flex-wrap gap-1 rounded-lg bg-slate-800 p-1 text-sm">
          {names.length > 1 && names.map((n) => btn(n, props.modes[n].length))}
          {names.length === 1 && btn(names[0], all.length)}
          {btn('Weak', mode === 'Weak' ? weakPool.length : weakNow.length, '⚠ Weak')}
        </div>
        <div key={`${mode}-${round}`}>{children(pool, options)}</div>
      </div>
    </QuizKey.Provider>
  )

  function children(pool: Entity[], options: Entity[]) {
    return pool.length ? props.children(pool, options) : <p className="text-slate-400">Nothing here yet.</p>
  }
}

/** Correct answer card, plus what the user picked when wrong. */
function Comparison({ item, chosen, wrong }: { item: Entity; chosen: Entity[]; wrong: boolean }) {
  const sameKind = chosen.length === 1 && chosen[0].kind === item.kind
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <EntityCard e={item} label={wrong ? 'Correct answer' : undefined} />
      {wrong && sameKind && <EntityCard e={chosen[0]} label="Your pick" />}
      {wrong && !sameKind && chosen.length > 0 && (
        <div className="space-y-2 rounded-lg bg-slate-900/80 p-3">
          <div className="text-xs uppercase tracking-wide text-slate-400">Your pick</div>
          <div className="flex flex-wrap gap-2">
            {chosen.map((c) => (
              <Icon key={c.apiName} e={c} size="size-9" tooltip />
            ))}
          </div>
        </div>
      )}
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

/** End-of-round screen with the misses to review. */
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
