import { Fragment } from 'react'
import {
  STAT_LABELS, championsWith, cleanText, icon, itemByApi, traitsOf,
  type Champion, type Entity, type Item, type Stats, type Trait,
} from './data'

export const COST_COLORS: Record<number, string> = {
  1: 'ring-slate-400',
  2: 'ring-emerald-500',
  3: 'ring-sky-500',
  4: 'ring-fuchsia-500',
  5: 'ring-amber-400',
  7: 'ring-rose-500',
}

/** Entity icon. `tooltip` shows the name on hover (instead of the slow native title). */
export function Icon({ e, size = 'size-10', tooltip }: { e: Entity; size?: string; tooltip?: boolean }) {
  const look =
    e.kind === 'champions' ? `ring-2 ${COST_COLORS[e.cost] ?? ''}` : e.kind === 'traits' ? 'bg-slate-800 p-1' : ''
  const img = (
    <img src={icon(e)} alt={e.name} title={tooltip ? undefined : e.name} className={`${size} shrink-0 rounded ${look}`} />
  )
  if (!tooltip) return img
  return (
    <span className="group relative inline-flex">
      {img}
      <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1 -translate-x-1/2 whitespace-nowrap rounded bg-black px-2 py-0.5 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100">
        {e.name}
      </span>
    </span>
  )
}

// Display order; stats not listed here go last.
const STAT_ORDER = ['hp', 'ad', 'ap', 'ar', 'mr', 'as', 'crit', 'mana', 'manaRegen', 'ov', 'dr']
const rank = (k: string) => (STAT_ORDER.indexOf(k) + 1 || 99)

export function StatList({ stats, className = '' }: { stats: Stats | null; className?: string }) {
  const entries = Object.entries(stats ?? {}).sort(([a], [b]) => rank(a) - rank(b))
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
          <Icon e={itemByApi.get(c)!} size={size} tooltip />
        </Fragment>
      ))}
    </div>
  )
}

/** Trait icons with names, e.g. for a champion. */
export function TraitChips({ traits }: { traits: Trait[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {traits.map((t) => (
        <span key={t.apiName} className="flex items-center gap-1.5 rounded-full bg-slate-800 py-0.5 pl-0.5 pr-3 text-sm">
          <Icon e={t} size="size-6" /> {t.name}
        </span>
      ))}
    </div>
  )
}

const Text = ({ children }: { children: string }) =>
  children ? <p className="whitespace-pre-line text-sm text-slate-300">{children}</p> : null

const Header = ({ e, sub }: { e: Entity; sub?: string }) => (
  <div className="flex items-center gap-3">
    <Icon e={e} size="size-12" />
    <div>
      <div className="font-semibold">{e.name}</div>
      {sub && <div className="text-xs text-slate-400">{sub}</div>}
    </div>
  </div>
)

function ItemBody({ item }: { item: Item }) {
  return (
    <>
      <Header e={item} />
      <Text>{cleanText(item.description)}</Text>
      <StatList stats={item.stats} className="text-sm" />
      {item.composition.length > 0 && <Recipe item={item} />}
    </>
  )
}

function ChampionBody({ champ }: { champ: Champion }) {
  return (
    <>
      <Header e={champ} sub={`${champ.cost}-cost · ${champ.role}`} />
      <TraitChips traits={traitsOf(champ)} />
      <div className="text-sm font-semibold">{champ.abilityName}</div>
      <Text>{cleanText(champ.ability)}</Text>
    </>
  )
}

function TraitBody({ trait }: { trait: Trait }) {
  return (
    <>
      <Header e={trait} sub={trait.type} />
      <Text>{cleanText(trait.description)}</Text>
      <ul className="space-y-0.5 text-sm text-slate-300">
        {trait.effects.map((fx, i) => (
          <li key={i}>{cleanText(fx)}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2 pt-1">
        {championsWith(trait).map((c) => (
          <Icon key={c.apiName} e={c} size="size-8" tooltip />
        ))}
      </div>
    </>
  )
}

/** Everything about an entity: the answer card shown after each question. */
export function EntityCard({ e, label }: { e: Entity; label?: string }) {
  return (
    <div className="space-y-2 rounded-lg bg-slate-900/80 p-3">
      {label && <div className="text-xs uppercase tracking-wide text-slate-400">{label}</div>}
      {e.kind === 'items' ? <ItemBody item={e} /> : e.kind === 'champions' ? <ChampionBody champ={e} /> : <TraitBody trait={e} />}
    </div>
  )
}
