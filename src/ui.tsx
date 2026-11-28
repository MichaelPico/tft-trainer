import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  STAT_LABELS, championsWith, cleanText, icon, isFlex, itemByApi, traitSubtitle, traitsOf,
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
const HOLD_MS = 400

// Phones have no hover, so every tooltip also opens with press-and-hold. Mouse input keeps using hover.

/**
 * Press-and-hold on touch screens (mouse is ignored). Moving the finger cancels it, so scrolling
 * and dragging still work. The click that follows a hold is swallowed, so holding an answer to
 * read its name doesn't also pick it, and the long-press menu is suppressed.
 */
function useHold(onHold: () => void) {
  const timer = useRef(0)
  const start = useRef<{ x: number; y: number } | null>(null)
  const held = useRef(false)
  const cancel = () => {
    clearTimeout(timer.current)
    start.current = null
  }
  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse') return
      cancel()
      held.current = false
      start.current = { x: e.clientX, y: e.clientY }
      timer.current = window.setTimeout(() => {
        held.current = true
        onHold()
      }, HOLD_MS)
    },
    onPointerMove: (e: React.PointerEvent) => {
      const s = start.current
      if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 8) cancel()
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onClickCapture: (e: React.MouseEvent) => {
      if (!held.current) return
      held.current = false
      e.stopPropagation()
      e.preventDefault()
    },
    onContextMenu: (e: React.MouseEvent) => {
      if (held.current || start.current) e.preventDefault()
    },
  }
}

/** While `open`, closes on the next tap or click anywhere, or on scroll. */
function useDismiss(open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return
    // Deferred, so the touch that opened it doesn't close it right away.
    const t = window.setTimeout(() => {
      document.addEventListener('pointerdown', close, true)
      window.addEventListener('scroll', close, true)
    })
    return () => {
      clearTimeout(t)
      document.removeEventListener('pointerdown', close, true)
      window.removeEventListener('scroll', close, true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
}

const noCallout = 'select-none [-webkit-touch-callout:none]'

/** Small text label above `children`: on hover with a mouse, on press-and-hold on touch screens. */
export function Tip({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  useDismiss(open, () => setOpen(false))
  useEffect(() => {
    if (!open) return
    const t = window.setTimeout(() => setOpen(false), 2500)
    return () => clearTimeout(t)
  }, [open])
  return (
    <span {...useHold(() => setOpen(true))} className={`group relative inline-flex ${noCallout}`}>
      {children}
      <span
        className={`pointer-events-none absolute bottom-full left-1/2 z-20 mb-1 -translate-x-1/2 whitespace-nowrap rounded bg-black px-2 py-0.5 text-xs text-white transition-opacity group-hover:opacity-100 ${open ? 'opacity-100' : 'opacity-0'}`}
      >
        {label}
      </span>
    </span>
  )
}

/**
 * Shows the entity's full card next to `children`: on hover with a mouse, on press-and-hold on
 * touch screens (then it stays until the next tap). Not for quiz answer grids (it would give answers away).
 */
export function HoverCard({ e, children }: { e: Entity; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null)
  const timer = useRef(0)
  const [pos, setPos] = useState<{ left: number; top: number; above: boolean; width: number; maxHeight: number } | null>(null)

  const open = () => {
    const r = ref.current?.getBoundingClientRect()
    if (!r) return
    const width = Math.min(CARD_WIDTH, window.innerWidth - 16) // fits narrow phone screens
    const above = r.top > window.innerHeight / 2 // open towards the side with more room
    const left = Math.min(Math.max(8, r.left + r.width / 2 - width / 2), window.innerWidth - width - 8)
    const maxHeight = (above ? r.top : window.innerHeight - r.bottom) - 14
    setPos({ left, top: above ? r.top - 6 : r.bottom + 6, above, width, maxHeight })
  }
  const close = () => {
    clearTimeout(timer.current)
    setPos(null)
  }
  useDismiss(!!pos, close)

  return (
    <span
      ref={ref}
      {...useHold(open)}
      onPointerEnter={(ev) => ev.pointerType === 'mouse' && (timer.current = window.setTimeout(open, 120))}
      onPointerLeave={(ev) => ev.pointerType === 'mouse' && close()}
      className={`inline-flex ${noCallout}`}
    >
      {children}
      {pos &&
        createPortal(
          <div
            style={{
              left: pos.left, top: pos.top, width: pos.width, maxHeight: pos.maxHeight,
              transform: pos.above ? 'translateY(-100%)' : undefined,
            }}
            className="pointer-events-none fixed z-50 overflow-hidden rounded-lg text-left shadow-2xl ring-1 ring-slate-700 [&>div]:bg-slate-900"
          >
            <EntityCard e={e} />
          </div>,
          document.body,
        )}
    </span>
  )
}

/**
 * Entity icon. `tooltip`: true = name label; 'card' = full info card (both on hover, or
 * press-and-hold on touch screens).
 */
export function Icon({ e, size = 'size-10', tooltip }: { e: Entity; size?: string; tooltip?: boolean | 'card' }) {
  const look =
    e.kind === 'champions' ? `ring-2 ${COST_COLORS[e.cost] ?? ''}` : e.kind === 'traits' ? 'bg-slate-800 p-1' : ''
  const img = (
    <img
      src={icon(e)}
      alt={e.name}
      title={tooltip ? undefined : e.name}
      draggable={false}
      className={`${size} shrink-0 rounded ${look}`}
    />
  )
  if (tooltip === 'card') return <HoverCard e={e}>{img}</HoverCard>
  if (!tooltip) return img
  return <Tip label={e.name}>{img}</Tip>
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
        <li key={k}>
          <Tip label={STAT_LABELS[k] ?? k}>
            <span className="flex items-center gap-1.5">
              <img src={`${import.meta.env.BASE_URL}stats/${k}.png`} alt={STAT_LABELS[k] ?? k} draggable={false} className="size-[1.25em]" />
              <span className="font-semibold">+{v}</span>
            </span>
          </Tip>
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

const badge = (colors: string, text: string) => (
  <span className={`whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${colors}`}>{text}</span>
)

/** `plain`: no label of its own (e.g. inside a tile whose hover card already explains it). */
export const FlexBadge = ({ plain }: { plain?: boolean }) => {
  const b = badge('bg-amber-500/20 text-amber-300', 'Flex')
  return plain ? b : <Tip label="3 shared traits: great for flexing">{b}</Tip>
}

/** Champion that must be unlocked before it shows up in shops. `compact`: lock only. */
export const UnlockBadge = ({ plain, compact }: { plain?: boolean; compact?: boolean }) => {
  const b = badge('bg-violet-500/20 text-violet-300', compact ? '🔒' : '🔒 Unlock')
  return plain ? b : <Tip label="Must be unlocked first">{b}</Tip>
}

/** Flex / Unlock badges of a champion (nothing if it has neither). */
export function ChampionBadges({ c, plain, compact }: { c: Champion; plain?: boolean; compact?: boolean }) {
  const flex = isFlex(c)
  const locked = c.unlocks.length > 0
  if (!flex && !locked) return null
  return (
    <span className="flex flex-wrap justify-center gap-1">
      {flex && <FlexBadge plain={plain} />}
      {locked && <UnlockBadge plain={plain} compact={compact} />}
    </span>
  )
}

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
        <ChampionBadges c={champ} />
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
      <Header e={trait} sub={traitSubtitle(trait)} />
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
