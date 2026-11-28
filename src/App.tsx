import { useState } from 'react'
import { DESCRIPTION_MODES, RECIPE_MODES, cleanText, sameRecipe, sameStats, statsPool } from './data'
import { ModeSwitch, Recipe, StatList } from './quiz'
import { PickItemQuiz } from './quizzes/PickItemQuiz'
import { RecipeQuiz } from './quizzes/RecipeQuiz'

const QUIZZES = {
  description: () => (
    <ModeSwitch modes={DESCRIPTION_MODES}>
      {(pool) => (
        <PickItemQuiz
          title="Which item has this description?"
          pool={pool}
          prompt={(item) => <p className="whitespace-pre-line">{cleanText(item.description)}</p>}
        />
      )}
    </ModeSwitch>
  ),
  stats: () => (
    <PickItemQuiz
      title="Which item has these stats?"
      pool={statsPool}
      isCorrect={sameStats}
      prompt={(item) => <StatList stats={item.stats} className="text-lg" />}
    />
  ),
  recipe: () => <ModeSwitch modes={RECIPE_MODES}>{(pool) => <RecipeQuiz pool={pool} />}</ModeSwitch>,
  buildsInto: () => (
    <ModeSwitch modes={RECIPE_MODES}>
      {(pool) => (
        <PickItemQuiz
          title="What do these components build?"
          pool={pool}
          isCorrect={(choice, answer) => sameRecipe(choice.composition, answer.composition)}
          prompt={(item) => <Recipe item={item} size="size-14" />}
        />
      )}
    </ModeSwitch>
  ),
}

const TABS: [keyof typeof QUIZZES, string][] = [
  ['description', 'Description'],
  ['stats', 'Stats'],
  ['recipe', 'Recipe'],
  ['buildsInto', 'Builds into'],
]

export default function App() {
  const [tab, setTab] = useState<keyof typeof QUIZZES>('description')
  const Quiz = QUIZZES[tab]

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      <h1 className="text-2xl font-bold">TFT Set 19 · Items</h1>
      <nav className="flex flex-wrap gap-2">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`rounded-full px-4 py-1.5 text-sm ${tab === key ? 'bg-sky-600' : 'bg-slate-800 hover:bg-slate-700'}`}
          >
            {label}
          </button>
        ))}
      </nav>
      <Quiz key={tab} />
    </main>
  )
}
