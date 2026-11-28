import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  STAT_LABELS, championsWith, cleanText, icon, isFlex, itemByApi, traitsOf,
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

const CARD_WIDTH = 320

/** Shows the entity's full card next to `children` on hover. Not for quiz answer grids (it would give answers away). */
export function HoverCard({ e, children }: { e: Entity; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null)
  const timer = useRef(0)
  const [pos, setPos] = useState<{ left: number; top: number; above: boolean } | null>(null)

  const show = () => {
    timer.current = window.setTimeout(() => {
      const r = ref.current?.getBoundingClientRect()
      if (!r) return
      const above = r.top > window.innerHeight / 2 // open towards the side with more room
      const left = Math.min(Math.max(8, r.left + r.width / 2 - CARD_WIDTH / 2), window.innerWidth - CARD_WIDTH - 8)
      setPos({ left, top: above ? r.top - 6 : r.bottom + 6, above })
    }, 120)
  }
  const hide = () => {
    clearTimeout(timer.current)
    setPos(null)
  }
  useEffect(() => {
    if (!pos) return
    window.addEventListener('scroll', hide, true)
    return () => window.removeEventListener('scroll', hide, true)
  }, [pos])

  return (
    <span ref={ref} onMouseEnter={show} onMouseLeave={hide} className="inline-flex">
      {children}
      {pos &&
        createPortal(
          <div
            style={{ left: pos.left, top: pos.top, width: CARD_WIDTH, transform: pos.above ? 'translateY(-100%)' : undefined }}
            className="pointer-events-none fixed z-50 rounded-lg text-left shadow-2xl ring-1 ring-slate-700 [&>div]:bg-slate-900"
          >
            <EntityCard e={e} />
          </div>,
          document.body,
        )}
    </span>
  )
}

/**
 * Entity icon. `tooltip`: true = name on hover; 'card' = full info card on hover.
 */
export function Icon({ e, size = 'size-10', tooltip }: { e: Entity; size?: string; tooltip?: boolean | 'card' }) {
  const look =
    e.kind === 'champions' ? `ring-2 ${COST_COLORS[e.cost] ?? ''}` : e.kind === 'traits' ? 'bg-slate-800 p-1' : ''
  const img = (
    <img src={icon(e)} alt={e.name} title={tooltip ? undefined : e.name} className={`${size} shrink-0 rounded ${look}`} />
  )
  if (tooltip === 'card') return <HoverCard e={e}>{img}</HoverCard>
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
          <Icon e={itemByApi.get(c)!} size={size} tooltip="card" />
        </Fragment>
      ))}
    </div>
  )
}

/** Trait icons with names, e.g. for a champion. */
export function TraitChips({ traits, hover }: { traits: Trait[]; hover?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {traits.map((t) => {
        const chip = (
          <span className="flex items-center gap-1.5 rounded-full bg-slate-800 py-0.5 pl-0.5 pr-3 text-sm">
            <Icon e={t} size="size-6" /> {t.name}
          </span>
        )
        return hover ? <HoverCard key={t.apiName} e={t}>{chip}</HoverCard> : <Fragment key={t.apiName}>{chip}</Fragment>
      })}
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

export const FlexBadge = () => (
  <span title="3 shared traits: great for flexing between comps" className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-300">
    Flex
  </span>
)

/** Long text, optionally collapsed behind a "summary" toggle. */
function Details({ summary, collapsed, children }: { summary: string; collapsed?: boolean; children: ReactNode }) {
  if (!collapsed) return <>{children}</>
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-slate-400 hover:text-slate-200">{summary}</summary>
      <div className="mt-1 space-y-1">{children}</div>
    </details>
  )
}

export function UnlockList({ unlocks, large }: { unlocks: string[]; large?: boolean }) {
  return (
    <div className={`rounded-md bg-violet-950/60 px-2 py-1.5 text-violet-200 ${large ? 'text-base' : 'text-sm'}`}>
      <span className="mr-1">🔒</span>
      <span className="text-xs font-semibold uppercase tracking-wide text-violet-300">Unlock</span>
      <ul className={unlocks.length > 1 ? 'mt-1 list-disc pl-5' : 'inline'}>
        {unlocks.map((u) => (
          <li key={u} className={unlocks.length > 1 ? '' : 'ml-2 inline'}>
            {u}
          </li>
        ))}
      </ul>
    </div>
  )
}

function ChampionBody({ champ, compact }: { champ: Champion; compact?: boolean }) {
  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <Header e={champ} sub={`${champ.cost}-cost · ${champ.role}`} />
        {isFlex(champ) && <FlexBadge />}
      </div>
      <TraitChips traits={traitsOf(champ)} hover />
      {champ.unlocks.length > 0 && <UnlockList unlocks={champ.unlocks} />}
      <Details summary={`Ability: ${champ.abilityName}`} collapsed={compact}>
        {!compact && <div className="text-sm font-semibold">{champ.abilityName}</div>}
        <Text>{cleanText(champ.ability)}</Text>
      </Details>
    </>
  )
}

export function TraitDescription({ trait }: { trait: Trait }) {
  return (
    <>
      <Text>{cleanText(trait.description)}</Text>
      <ul className="space-y-0.5 text-sm text-slate-300">
        {trait.effects.map((fx, i) => (
          <li key={i}>{cleanText(fx)}</li>
        ))}
      </ul>
    </>
  )
}

function TraitBody({ trait, compact }: { trait: Trait; compact?: boolean }) {
  return (
    <>
      <Header e={trait} sub={`${trait.type} · ${trait.breakpoints.join(' / ')}`} />
      <Details summary="Description" collapsed={compact}>
        <TraitDescription trait={trait} />
      </Details>
      <div className="flex flex-wrap gap-2 pt-1">
        {championsWith(trait).map((c) => (
          <Icon key={c.apiName} e={c} size="size-8" tooltip="card" />
        ))}
      </div>
    </>
  )
}

/** Everything about an entity: the answer card shown after each question. */
export function EntityCard({ e, label, compact }: { e: Entity; label?: string; compact?: boolean }) {
  return (
    <div className="space-y-2 rounded-lg bg-slate-900/80 p-3">
      {label && <div className="text-xs uppercase tracking-wide text-slate-400">{label}</div>}
      {e.kind === 'items' ? (
        <ItemBody item={e} />
      ) : e.kind === 'champions' ? (
        <ChampionBody champ={e} compact={compact} />
      ) : (
        <TraitBody trait={e} compact={compact} />
      )}
    </div>
  )
}
