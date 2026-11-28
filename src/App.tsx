import { useState, type ReactNode } from 'react'
import {
  CHAMPION_MODES, DESCRIPTION_MODES, RECIPE_MODES, STATS_MODES, TRAIT_MODES, UNLOCK_MODES,
  champions, championsWith, cleanText, maskName, sameSet, sameStats, traits, traitsOf,
  type Champion, type Entity, type Item, type Modes, type Trait,
} from './data'
import { resetProgress } from './progress'
import { ModeSwitch } from './quiz'
import { Icon, Recipe, StatList, TraitChips, UnlockList } from './ui'
import { MultiPickQuiz, PickQuiz } from './quizzes/PickQuiz'
import { RecipeQuiz } from './quizzes/RecipeQuiz'
import { CostQuiz } from './quizzes/CostQuiz'
import { TRAIT_GROUPS } from './components/EntityGrid'
import { ChampionBrowser, ComboFinder, TraitBrowser } from './browse/Browse'

type QuizDef = { label: string; modes: Modes; render: (pool: Entity[], options: Entity[]) => ReactNode }

const text = (s: string) => <p className="whitespace-pre-line">{s}</p>
const asItem = (pool: Entity[]) => pool as Item[]
const asChamp = (pool: Entity[]) => pool as Champion[]
const asTrait = (pool: Entity[]) => pool as Trait[]
const champHeader = (c: Champion) => (
  <div className="flex items-center gap-4">
    <Icon e={c} size="size-16" />
    <div className="text-xl font-semibold">{c.name}</div>
  </div>
)

// Sections and tabs are ordered by how much they matter to a typical player:
// champions and traits first (what you need to read a board and build comps),
// items last (most players already know them).
const SECTIONS: Record<string, Record<string, QuizDef>> = {
  Champions: {
    traits: {
      label: 'Traits',
      modes: CHAMPION_MODES,
      render: (pool) => (
        <MultiPickQuiz
          title="Select this champion's traits"
          pool={asChamp(pool)}
          options={traits}
          groups={TRAIT_GROUPS}
          answerOf={traitsOf}
          prompt={champHeader}
        />
      ),
    },
    fromTraits: {
      label: 'From traits',
      modes: CHAMPION_MODES,
      render: (pool) => (
        <PickQuiz
          title="Which champion has these traits?"
          pool={asChamp(pool)}
          options={champions}
          isCorrect={(c, q) => sameSet((c as Champion).traits, q.traits)}
          prompt={(c) => (
            <div className="space-y-2">
              <TraitChips traits={traitsOf(c)} />
              <div className="text-sm text-slate-400">{c.cost}-cost</div>
            </div>
          )}
        />
      ),
    },
    cost: { label: 'Cost', modes: { All: champions }, render: (pool) => <CostQuiz pool={pool} /> },
    unlock: {
      label: 'Unlock',
      modes: UNLOCK_MODES,
      render: (pool) => (
        <PickQuiz
          title="Which champion does this unlock?"
          pool={asChamp(pool)}
          options={UNLOCK_MODES.All}
          isCorrect={(c, q) => c.name === q.name}
          prompt={(c) => <UnlockList large unlocks={c.unlocks.map((u) => maskName(u, c.name))} />}
        />
      ),
    },
    ability: {
      label: 'Ability',
      modes: CHAMPION_MODES,
      render: (pool) => (
        <PickQuiz
          title="Whose ability is this?"
          pool={asChamp(pool)}
          options={champions}
          isCorrect={(c, q) => c.name === q.name}
          prompt={(c) => text(maskName(cleanText(c.ability), c.name))}
        />
      ),
    },
  },
  Traits: {
    champions: {
      label: 'Champions',
      modes: TRAIT_MODES,
      render: (pool) => (
        <MultiPickQuiz
          title="Select every champion with this trait"
          pool={asTrait(pool)}
          options={champions}
          answerOf={championsWith}
          prompt={(t) => (
            <div className="flex items-center gap-4">
              <Icon e={t} size="size-16" />
              <div>
                <div className="text-xl font-semibold">{t.name}</div>
                <div className="text-sm text-slate-400">{t.type}</div>
              </div>
            </div>
          )}
        />
      ),
    },
    description: {
      label: 'Description',
      modes: TRAIT_MODES,
      render: (pool, options) => (
        <PickQuiz
          title="Which trait is this?"
          pool={asTrait(pool)}
          options={options}
          prompt={(t) => (
            <div className="space-y-2">
              {text(maskName(cleanText(t.description), t.name))}
              <ul className="text-sm text-slate-300">
                {t.effects.map((fx, i) => (
                  <li key={i}>{maskName(cleanText(fx), t.name)}</li>
                ))}
              </ul>
            </div>
          )}
        />
      ),
    },
  },
  Items: {
    recipe: { label: 'Recipe', modes: RECIPE_MODES, render: (pool) => <RecipeQuiz pool={pool} /> },
    buildsInto: {
      label: 'Builds into',
      modes: RECIPE_MODES,
      render: (pool, options) => (
        <PickQuiz
          title="What do these components build?"
          pool={asItem(pool)}
          options={options}
          isCorrect={(c, q) => sameSet((c as Item).composition, q.composition)}
          prompt={(i) => <Recipe item={i} size="size-14" />}
        />
      ),
    },
    description: {
      label: 'Description',
      modes: DESCRIPTION_MODES,
      render: (pool, options) => (
        <PickQuiz title="Which item has this description?" pool={asItem(pool)} options={options} prompt={(i) => text(cleanText(i.description))} />
      ),
    },
    stats: {
      label: 'Stats',
      modes: STATS_MODES,
      render: (pool, options) => (
        <PickQuiz
          title="Which item has these stats?"
          pool={asItem(pool)}
          options={options}
          isCorrect={(c, q) => sameStats(c as Item, q)}
          prompt={(i) => <StatList stats={i.stats} className="text-lg" />}
        />
      ),
    },
  },
}

// Reference pages (no quiz): read and filter the data. Traits first: reading
// who is in each trait is the quickest way to learn the champions.
const BROWSE: Record<string, { label: string; render: () => ReactNode }> = {
  traits: { label: 'Traits', render: () => <TraitBrowser /> },
  champions: { label: 'Champions', render: () => <ChampionBrowser /> },
  combos: { label: 'Combos', render: () => <ComboFinder /> },
}

const TABS: Record<string, Record<string, { label: string }>> = {
  Champions: SECTIONS.Champions,
  Traits: SECTIONS.Traits,
  Browse: BROWSE,
  Items: SECTIONS.Items,
}

const pill = (active: boolean) =>
  `rounded-full px-4 py-1.5 text-sm ${active ? 'bg-sky-600' : 'bg-slate-800 hover:bg-slate-700'}`

export default function App() {
  const [section, setSection] = useState('Champions')
  const tabs = TABS[section]
  const [tab, setTab] = useState(Object.keys(tabs)[0])
  const quizKey = `${section}.${tab}`
  const page =
    section === 'Browse' ? (
      <div key={tab}>{BROWSE[tab].render()}</div>
    ) : (
      <ModeSwitch key={quizKey} quizKey={quizKey} modes={SECTIONS[section][tab].modes}>
        {SECTIONS[section][tab].render}
      </ModeSwitch>
    )

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">TFT Set 19 Trainer</h1>
        <div className="flex gap-1 rounded-lg bg-slate-800 p-1">
          {Object.keys(TABS).map((s) => (
            <button
              key={s}
              onClick={() => {
                setSection(s)
                setTab(Object.keys(TABS[s])[0])
              }}
              className={`rounded-md px-3 py-1 text-sm ${s === section ? 'bg-slate-600' : 'text-slate-400 hover:text-slate-100'}`}
            >
              {s}
            </button>
          ))}
        </div>
      </header>
      <nav className="flex flex-wrap gap-2">
        {Object.entries(tabs).map(([key, q]) => (
          <button key={key} onClick={() => setTab(key)} className={pill(key === tab)}>
            {q.label}
          </button>
        ))}
      </nav>
      <p className="hidden text-xs text-slate-500 pointer-coarse:block">Tip: press and hold an icon to see its name or details.</p>
      {page}
      <footer className="pt-8 text-right">
        <button
          onClick={() => confirm('Forget all saved progress (weak items)?') && resetProgress()}
          className="text-xs text-slate-500 hover:text-slate-300"
        >
          Reset saved progress
        </button>
      </footer>
    </main>
  )
}
