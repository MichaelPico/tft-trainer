import { useMemo, useState, type ReactNode } from 'react'
import { COSTS, champions, championsWith, isFlex, teamTraits, traits, type Champion, type Trait } from '../data'
import { bestCombos, choose } from '../combos'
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

// The search skips groups that can't make the top list, so even full boards usually finish
// quickly; past this limit it stops and shows the best groups found so far.
const TIME_LIMIT_MS = 2000
const SHOWN = 50
const SIZES = [2, 3, 4, 5, 6, 7, 8, 9, 10]

// Lookup tables for bestCombos: traits by index (unique ones too: they activate with one unit),
// and each champion's trait indices.
const traitIndex = new Map(traits.map((t, i) => [t.id, i]))
const unitTraits = champions.map((c) => c.traits.filter((id) => traitIndex.has(id)).map((id) => traitIndex.get(id)!))
const breakpoints = traits.map((t) => t.breakpoints)
const champIndex = new Map(champions.map((c, i) => [c.apiName, i]))

export function ComboFinder() {
  const [costs, setCosts] = useState<number[]>([1])
  const [size, setSize] = useState(3)
  const [required, setRequired] = useState<string[]>([])

  const candidates = champions.filter((c) => costs.includes(c.cost)).sort(byCost)
  const must = candidates.filter((c) => required.includes(c.apiName))
  const rest = candidates.filter((c) => !required.includes(c.apiName))
  const k = size - must.length
  const { results, complete } = useMemo(() => {
    if (k < 0) return { results: [], complete: true }
    const ids = (list: Champion[]) => list.map((c) => champIndex.get(c.apiName)!)
    const { teams, complete } = bestCombos(unitTraits, breakpoints, ids(must), ids(rest), k, SHOWN, TIME_LIMIT_MS)
    const results = teams.map((team) => {
      const units = team.map((i) => champions[i]).sort(byCost)
      const traits = teamTraits(units)
      return { team: units, traits, points: traits.reduce((s, t) => s + t.points, 0) }
    })
    return { results, complete }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [costs.join(), size, required.join()])

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-400">
        Best groups of champions by trait points: each trait is worth its highest active breakpoint (Pentakill 5 = 5 points,
        Pentakill 4 = 3, one unit wasted). Ties go to the deepest trait. Click champions to require them.
      </p>
      <CostChips value={costs} onChange={(v) => (setCosts(v), setRequired(required.filter((r) => champions.some((c) => c.apiName === r && v.includes(c.cost)))))} />
      <Row label="Size">
        {SIZES.map((n) => (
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
      {!complete && (
        <p className="text-amber-300">
          {choose(rest.length, k).toLocaleString()} possible groups: the search stopped after {TIME_LIMIT_MS / 1000} s, so these are the
          best found so far. Pick fewer costs or require some champions for exact results.
        </p>
      )}
      <ol className="space-y-2">
        {results.map((r, i) => (
          <li key={r.team.map((c) => c.apiName).join()} className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-900/80 p-2">
            <span className="w-6 text-right text-sm text-slate-500">{i + 1}</span>
            <span title="Trait points" className="w-10 text-sm font-semibold text-emerald-300">
              {r.points} pt
            </span>
            <div className="flex gap-1">
              {r.team.map((c) => (
                <Unit key={c.apiName} c={c} />
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {r.traits.map(({ trait, count, points }) => (
                <HoverCard key={trait.id} e={trait}>
                  <span
                    className={`flex items-center gap-1 rounded-full py-0.5 pl-0.5 pr-2 text-xs ${points ? 'bg-emerald-900/60 text-emerald-200' : 'bg-slate-800 text-slate-500'}`}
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
