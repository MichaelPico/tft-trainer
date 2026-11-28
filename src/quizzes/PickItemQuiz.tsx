import { type ReactNode } from 'react'
import { type Item } from '../data'
import { QuizShell, QuizSummary, useQuiz } from '../quiz'
import { ItemGrid } from '../components/ItemGrid'

/** Generic "here's a clue, pick the item" quiz. */
export function PickItemQuiz(props: {
  title: string
  pool: Item[]
  prompt: (item: Item) => ReactNode
  isCorrect?: (choice: Item, answer: Item) => boolean
}) {
  const quiz = useQuiz(props.pool)
  if (quiz.done) return <QuizSummary quiz={quiz} />

  const { current, result, answer } = quiz
  const isCorrect = props.isCorrect ?? ((c, a) => c.apiName === a.apiName)

  return (
    <QuizShell
      title={props.title}
      quiz={quiz}
      prompt={props.prompt(current)}
      answer={
        <ItemGrid
          key={`${quiz.index}-${current.apiName}`}
          options={props.pool}
          guessed={quiz.guessed}
          answer={result === null ? undefined : { correct: current, chosen: quiz.chosen }}
          onPick={(choice) => answer(choice, isCorrect(choice, current))}
        />
      }
    />
  )
}
