import { useState, type ReactNode } from 'react'
import { type Entity } from '../data'
import { QuizShell, QuizSummary, useQuiz } from '../quiz'
import { EntityGrid, type Group } from '../components/EntityGrid'

/** "Here's a clue, pick the one" quiz. Questions come from `pool`, answers from `options`. */
export function PickQuiz<T extends Entity>(props: {
  title: string
  pool: T[]
  options: Entity[]
  prompt: (q: T) => ReactNode
  isCorrect?: (choice: Entity, q: T) => boolean
}) {
  const quiz = useQuiz(props.pool)
  if (quiz.done) return <QuizSummary quiz={quiz} />

  const { current, result, chosen } = quiz
  const q = current as T
  const isCorrect = props.isCorrect ?? ((c: Entity) => c.apiName === q.apiName)

  return (
    <QuizShell
      title={props.title}
      quiz={quiz}
      prompt={props.prompt(q)}
      answer={
        <EntityGrid
          key={quiz.index}
          options={props.options}
          guessed={quiz.guessed}
          disabled={result !== null}
          mark={(o) =>
            result === null ? undefined : o.apiName === q.apiName ? 'correct' : chosen.some((c) => c.apiName === o.apiName) ? 'wrong' : undefined
          }
          onClick={(choice) => quiz.answer([choice], isCorrect(choice, q))}
        />
      }
    />
  )
}

/** "Select all that apply" quiz: e.g. a champion's traits, or a trait's champions. */
export function MultiPickQuiz<T extends Entity>(props: {
  title: string
  pool: T[]
  options: Entity[]
  prompt: (q: T) => ReactNode
  answerOf: (q: T) => Entity[]
  groups?: Group[]
}) {
  const quiz = useQuiz(props.pool)
  const [selected, setSelected] = useState<Entity[]>([])
  if (quiz.done) return <QuizSummary quiz={quiz} />

  const { current, result } = quiz
  const q = current as T
  const answer = props.answerOf(q)
  const has = (list: Entity[], e: Entity) => list.some((x) => x.apiName === e.apiName)

  const toggle = (e: Entity) => setSelected((s) => (has(s, e) ? s.filter((x) => x.apiName !== e.apiName) : [...s, e]))
  const check = () => {
    if (!selected.length) return
    const ok = selected.length === answer.length && selected.every((s) => has(answer, s))
    quiz.answer(selected, ok)
  }
  const next = () => {
    setSelected([])
    quiz.next()
  }

  return (
    <QuizShell
      title={props.title}
      quiz={{ ...quiz, next }}
      prompt={props.prompt(q)}
      answer={
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <button
              onClick={check}
              disabled={result !== null || !selected.length}
              className="rounded bg-sky-600 px-4 py-1.5 enabled:hover:bg-sky-500 disabled:opacity-40"
            >
              Check ⏎
            </button>
            <span className="text-sm text-slate-400">
              {selected.length} selected · {answer.length} expected · Enter on an empty search checks
            </span>
          </div>
          <EntityGrid
            key={quiz.index}
            options={props.options}
            groups={props.groups}
            disabled={result !== null}
            onClick={toggle}
            onEnter={check}
            mark={(o) => {
              if (result === null) return has(selected, o) ? 'selected' : undefined
              if (has(answer, o)) return 'correct'
              if (has(selected, o)) return 'wrong'
            }}
          />
        </div>
      }
    />
  )
}
