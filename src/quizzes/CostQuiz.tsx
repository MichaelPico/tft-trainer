import { useState } from 'react'
import { COSTS, type Champion, type Entity } from '../data'
import { QuizShell, QuizSummary, useQuiz } from '../quiz'
import { Icon } from '../ui'

/** Show a champion, pick its cost (keys 1-9 work too). */
export function CostQuiz({ pool }: { pool: Entity[] }) {
  const quiz = useQuiz(pool as Champion[])
  const [picked, setPicked] = useState<number | null>(null)
  if (quiz.done) return <QuizSummary quiz={quiz} />

  const champ = quiz.current as Champion
  const pick = (cost: number) => {
    if (quiz.result !== null) return
    setPicked(cost)
    quiz.answer([], cost === champ.cost)
  }
  const next = () => {
    setPicked(null)
    quiz.next()
  }
  const color = (c: number) => {
    if (quiz.result === null) return 'bg-slate-800 hover:bg-slate-700'
    if (c === champ.cost) return 'bg-emerald-700'
    return c === picked ? 'bg-rose-700' : 'bg-slate-800 opacity-50'
  }

  return (
    <QuizShell
      title="How much does this champion cost?"
      quiz={{ ...quiz, next }}
      prompt={
        <div className="flex items-center gap-4">
          <Icon e={{ ...champ, cost: 0 }} size="size-16" />
          <div className="text-xl font-semibold">{champ.name}</div>
        </div>
      }
      answer={
        <div className="flex flex-wrap gap-2" onKeyDown={(e) => COSTS.includes(+e.key) && pick(+e.key)}>
          {COSTS.map((c, i) => (
            <button key={c} autoFocus={i === 0} onClick={() => pick(c)} className={`w-16 rounded-lg py-3 text-lg font-semibold ${color(c)}`}>
              {c}
            </button>
          ))}
        </div>
      }
    />
  )
}
