import { useMemo, useState, type ReactNode } from 'react'
import { COSTS, champions, championsWith, isFlex, synergyTier, teamTraits, traits, type Champion, type Trait } from '../data'
import { EntityCard, FlexBadge, HoverCard, Icon, TraitDescription } from '../ui'

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const byCost = (a: Champion, b: Champion) => a.cost - b.cost || a.name.localeCompare(b.name)
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

function Chip({ active, onClick, children, title }: { active: boolean; onClick: () => void; children: ReactNode; title?: string }) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={`rounded-full px-3 py-1 text-sm ${active ? 'bg-sky-600' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
    >
      {children}
    </button>
  )
}

const Search = ({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) => (
  <input
    value={value}
    onChange={(e) => onChange(e.target.value)}
    placeholder={placeholder}
    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 outline-none focus:border-sky-500"
  />
)

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-2">
    <span className="w-14 text-xs uppercase tracking-wide text-slate-500">{label}</span>
    {children}
  </div>
)

function CostChips({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  return (
    <Row label="Cost">
      {COSTS.map((c) => (
        <Chip key={c} active={value.includes(c)} onClick={() => onChange(toggle(value, c))}>
          {c}
        </Chip>
      ))}
    </Row>
  )
}

/** Champion icon with its name under it (names visible, for reading/learning). */
function Unit({ c, onClick, active }: { c: Champion; onClick?: () => void; active?: boolean }) {
  const body = (
    <>
      <Icon e={c} size="size-11" />
      <span className="text-[11px] leading-tight">{c.name}</span>
      {isFlex(c) && <FlexBadge />}
    </>
  )
  const cls = `flex w-16 flex-col items-center gap-1 rounded-lg p-1 text-center ${active ? 'bg-sky-900' : ''}`
  // Hover card wraps the whole tile; a plain div when not clickable
  // (browsers don't fire hover events on disabled buttons).
  return (
    <HoverCard e={c}>
      {onClick ? (
        <button onClick={onClick} className={`${cls} hover:bg-slate-800`}>
          {body}
        </button>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </HoverCard>
  )
}

export function ChampionBrowser() {
  const [q, setQ] = useState('')
  const [costs, setCosts] = useState<number[]>([])
  const [traitIds, setTraitIds] = useState<string[]>([])
  const [role, setRole] = useState('')
  const [flex, setFlex] = useState(false)
  const [locked, setLocked] = useState(false)
  const roles = [...new Set(champions.map((c) => c.role))].sort()

  const list = champions
    .filter(
      (c) =>
        norm(c.name).includes(norm(q)) &&
        (!costs.length || costs.includes(c.cost)) &&
        traitIds.every((id) => c.traits.includes(id)) &&
        (!role || c.role === role) &&
        (!flex || isFlex(c)) &&
        (!locked || c.unlocks.length > 0),
    )
    .sort(byCost)

  return (
    <div className="space-y-4">
      <Search value={q} onChange={setQ} placeholder="Search a champion…" />
      <CostChips value={costs} onChange={setCosts} />
      <Row label="Role">
        <select value={role} onChange={(e) => setRole(e.target.value)} className="rounded-lg bg-slate-800 px-3 py-1 text-sm">
          <option value="">Any role</option>
          {roles.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <Chip active={flex} onClick={() => setFlex(!flex)} title="Champions with 3 shared traits">
          Flex only
        </Chip>
        <Chip active={locked} onClick={() => setLocked(!locked)} title="Champions you must unlock first">
          🔒 Unlockable
        </Chip>
      </Row>
      <Row label="Traits">
        {traits.map((t) => (
          <button
            key={t.id}
            onClick={() => setTraitIds(toggle(traitIds, t.id))}
            className={`rounded-lg p-0.5 ${traitIds.includes(t.id) ? 'bg-sky-600' : 'hover:bg-slate-700'}`}
          >
            <Icon e={t} size="size-7" tooltip="card" />
          </button>
        ))}
      </Row>
      <div className="flex items-center justify-between text-sm text-slate-400">
        <span>{list.length} champions</span>
        <button
          onClick={() => (setQ(''), setCosts([]), setTraitIds([]), setRole(''), setFlex(false), setLocked(false))}
          className="hover:text-slate-200"
        >
          Clear filters
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((c) => (
          <EntityCard key={c.apiName} e={c} compact />
        ))}
      </div>
    </div>
  )
}

const TRAIT_TYPES = ['origin', 'class', 'unique']

export function TraitBrowser() {
  const [q, setQ] = useState('')
  const [types, setTypes] = useState<string[]>(['origin', 'class'])
  const [costs, setCosts] = useState<number[]>([])
  const nq = norm(q)

  // Search matches the trait name or any member's name ("where does Ahri go?").
  const list = traits
    .filter((t) => types.includes(t.type))
    .map((t) => ({ t, members: championsWith(t).filter((c) => !costs.length || costs.includes(c.cost)).sort(byCost) }))
    .filter(({ t, members }) => members.length && (norm(t.name).includes(nq) || members.some((c) => norm(c.name).includes(nq))))

  return (
    <div className="space-y-4">
      <Search value={q} onChange={setQ} placeholder="Search a trait or champion…" />
      <Row label="Type">
        {TRAIT_TYPES.map((t) => (
          <Chip key={t} active={types.includes(t)} onClick={() => setTypes(toggle(types, t))}>
            {t}
          </Chip>
        ))}
      </Row>
      <CostChips value={costs} onChange={setCosts} />
      <div className="space-y-3">
        {list.map(({ t, members }) => (
          <div key={t.id} className="space-y-2 rounded-lg bg-slate-900/80 p-3">
            <TraitHeader t={t} />
            <div className="flex flex-wrap gap-1">
              {members.map((c) => (
                <Unit key={c.apiName} c={c} />
              ))}
            </div>
          </div>
        ))}
        {!list.length && <p className="text-slate-400">No traits match.</p>}
      </div>
    </div>
  )
}

// Trait header + collapsible description (members are shown with names below it).
function TraitHeader({ t }: { t: Trait }) {
  return (
    <div className="flex items-start gap-3">
      <Icon e={t} size="size-10" />
      <div className="min-w-0 flex-1">
        <div className="font-semibold">
          {t.name} <span className="text-xs font-normal text-slate-400">{t.type} · {t.breakpoints.join(' / ')}</span>
        </div>
        <details className="text-sm">
          <summary className="cursor-pointer text-slate-400 hover:text-slate-200">Description</summary>
          <div className="mt-1 space-y-1">
            <TraitDescription trait={t} />
          </div>
        </details>
      </div>
    </div>
  )
}

/** Generates every k-sized combination of `arr`. */
function* combinations<T>(arr: T[], k: number, start = 0, acc: T[] = []): Generator<T[]> {
  if (acc.length === k) return yield acc
  for (let i = start; i <= arr.length - (k - acc.length); i++) yield* combinations(arr, k, i + 1, [...acc, arr[i]])
}
const choose = (n: number, k: number) => {
  let r = 1
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1)
  return Math.round(r)
}
const MAX_COMBOS = 300_000
const SHOWN = 50

export function ComboFinder() {
  const [costs, setCosts] = useState<number[]>([1])
  const [size, setSize] = useState(3)
  const [required, setRequired] = useState<string[]>([])

  const candidates = champions.filter((c) => costs.includes(c.cost)).sort(byCost)
  const must = candidates.filter((c) => required.includes(c.apiName))
  const rest = candidates.filter((c) => !required.includes(c.apiName))
  const k = size - must.length
  const total = k >= 0 ? choose(rest.length, k) : 0

  const results = useMemo(() => {
    if (k < 0 || total > MAX_COMBOS) return []
    const all = []
    for (const combo of combinations(rest, k)) {
      const team = [...must, ...combo]
      const tt = teamTraits(team)
      // Score only synergies that need 2+ units; 1-unit traits are active anyway.
      const syn = tt.map((x) => synergyTier(x.trait, x.count)).filter(Boolean)
      all.push({
        team,
        traits: tt,
        active: syn.length,
        tiers: syn.reduce((s, x) => s + x, 0),
        loose: tt.filter((x) => !x.tier).length,
      })
    }
    // Most 2+ synergies first, then higher tiers, then fewer dangling traits.
    all.sort((a, b) => b.active - a.active || b.tiers - a.tiers || a.loose - b.loose)
    return all.slice(0, SHOWN)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [costs.join(), size, required.join()])

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-400">
        Best groups of champions by active traits (origins and classes). Click champions to require them.
      </p>
      <CostChips value={costs} onChange={(v) => (setCosts(v), setRequired(required.filter((r) => champions.some((c) => c.apiName === r && v.includes(c.cost)))))} />
      <Row label="Size">
        {[2, 3, 4, 5].map((n) => (
          <Chip key={n} active={size === n} onClick={() => setSize(n)}>
            {n}
          </Chip>
        ))}
      </Row>
      <div className="flex flex-wrap gap-1">
        {candidates.map((c) => (
          <Unit key={c.apiName} c={c} active={required.includes(c.apiName)} onClick={() => setRequired(toggle(required, c.apiName))} />
        ))}
      </div>
      {k < 0 && <p className="text-amber-300">More required champions than the team size.</p>}
      {total > MAX_COMBOS && (
        <p className="text-amber-300">
          {total.toLocaleString()} combinations is too many. Pick fewer costs, a smaller size, or require some champions.
        </p>
      )}
      <ol className="space-y-2">
        {results.map((r, i) => (
          <li key={r.team.map((c) => c.apiName).join()} className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-900/80 p-2">
            <span className="w-6 text-right text-sm text-slate-500">{i + 1}</span>
            <div className="flex gap-1">
              {r.team.map((c) => (
                <Unit key={c.apiName} c={c} />
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {r.traits.map(({ trait, count, tier }) => (
                <HoverCard key={trait.id} e={trait}>
                  <span
                    className={`flex items-center gap-1 rounded-full py-0.5 pl-0.5 pr-2 text-xs ${tier ? 'bg-emerald-900/60 text-emerald-200' : 'bg-slate-800 text-slate-500'}`}
                  >
                    <Icon e={trait} size="size-5" /> {count} {trait.name}
                  </span>
                </HoverCard>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
