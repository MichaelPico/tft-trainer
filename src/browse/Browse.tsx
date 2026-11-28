import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { COSTS, champions, championsWith, isFlex, teamTraits, traitSubtitle, traits, type Champion, type Trait } from '../data'
import { LEVEL_PRESETS, bestCombos, choose, comboDataHash, comboKey, effectiveLimits } from '../combos'
import { ChampionBadges, EntityCard, HoverCard, Icon, TraitDescription } from '../ui'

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
function Unit({ c, onClick, active, owned }: { c: Champion; onClick?: () => void; active?: boolean; owned?: boolean }) {
  const body = (
    <>
      <Icon e={c} size="size-11" />
      <span className="text-[11px] leading-tight">{c.name}</span>
      <ChampionBadges c={c} plain compact />
    </>
  )
  const cls = `flex w-16 flex-col items-center gap-1 rounded-lg p-1 text-center ${active ? 'bg-sky-900' : owned ? 'bg-amber-900/60' : ''}`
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
          {t.name} <span className="text-xs font-normal text-slate-400">{traitSubtitle(t)}</span>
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
const BONUSES = [1, 2, 3]

// Lookup tables for bestCombos: traits by index (unique ones too: they activate with one unit),
// and each champion's trait indices and cost.
const traitIndex = new Map(traits.map((t, i) => [t.id, i]))
const unitTraits = champions.map((c) => c.traits.filter((id) => traitIndex.has(id)).map((id) => traitIndex.get(id)!))
const breakpoints = traits.map((t) => t.breakpoints)
const unitCost = champions.map((c) => c.cost)
const champIndex = new Map(champions.map((c, i) => [c.apiName, i]))

// Results of `npm run combos` (nothing required or owned): one file per size, downloaded when
// that size is picked, and used only when it matches the current data.
type ComboFile = { hash: string; champions: string[]; results: Record<string, number[][]> }
const comboFiles = import.meta.glob<ComboFile>('../../data/app/combos/size-*.json', { import: 'default' })
const loadFile = (size: number) => comboFiles[`../../data/app/combos/size-${size}.json`]
const loadedFiles = new Map<number, ComboFile | null>() // null = out of date
const dataHash = comboDataHash(champions, traits)
const stored = (file: ComboFile, key: string) =>
  file.results[key]?.map((t) => t.map((i) => champIndex.get(file.champions[i])!))
const ascending = (list: number[]) => [...list].sort((a, b) => a - b)

export function ComboFinder() {
  const [costs, setCosts] = useState<number[]>([1])
  const [size, setSize] = useState(3)
  const [limits, setLimits] = useState<Record<number, number>>({})
  const [required, setRequired] = useState<string[]>([])
  const [owned, setOwned] = useState<string[]>([])
  const [mode, setMode] = useState<'require' | 'own'>('require')
  const [bonus, setBonus] = useState(2)
  const [, setLoads] = useState(0) // re-render once a size file arrives

  useEffect(() => {
    const load = loadFile(size)
    if (!load || loadedFiles.has(size)) return
    load().then((file) => {
      const fresh = file.hash === dataHash
      if (!fresh) console.warn(`data/app/combos/size-${size}.json is out of date: run \`npm run combos -- ${size}\` again.`)
      loadedFiles.set(size, fresh ? file : null)
      setLoads((n) => n + 1)
    })
  }, [size])

  const candidates = champions.filter((c) => costs.includes(c.cost)).sort(byCost)
  const must = candidates.filter((c) => required.includes(c.apiName))
  const rest = candidates.filter((c) => !required.includes(c.apiName))
  const ownedHere = rest.filter((c) => owned.includes(c.apiName))
  const maxPerCost = effectiveLimits(costs, size, limits)
  const k = size - must.length
  const key = comboKey(costs, size, maxPerCost)
  // The level preset the current settings match, if any.
  const level = Object.entries(LEVEL_PRESETS).find(([lv, p]) => comboKey(p.costs, +lv, p.maxPerCost) === key)?.[0]

  const plain = !must.length && !ownedHere.length // nothing required or owned: precomputed results apply
  const loading = plain && !!loadFile(size) && !loadedFiles.has(size)
  const file = loadedFiles.get(size)

  const { results, complete, fromFile } = useMemo(() => {
    if (k < 0 || loading) return { results: [], complete: true, fromFile: false }
    const ids = (list: Champion[]) => list.map((c) => champIndex.get(c.apiName)!)
    const saved = plain && file ? stored(file, key) : undefined
    const bonuses: number[] = []
    for (const c of ownedHere) bonuses[champIndex.get(c.apiName)!] = bonus
    const { teams, complete } = saved
      ? { teams: saved, complete: true }
      : bestCombos({
          units: unitTraits, breakpoints, must: ids(must), rest: ids(rest), k,
          keep: SHOWN, timeLimit: TIME_LIMIT_MS, unitCost, maxPerCost, bonus: bonuses,
        })
    const results = teams.map((team) => {
      const units = team.map((i) => champions[i]).sort(byCost)
      const traits = teamTraits(units)
      const extra = units.filter((c) => ownedHere.includes(c)).length * bonus
      return { team: units, traits, points: traits.reduce((s, t) => s + t.points, 0), extra }
    })
    return { results, complete, fromFile: !!saved }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, required.join(), ownedHere.map((c) => c.apiName).join(), bonus, loading, file])

  const pickCosts = (v: number[]) => {
    setCosts(v)
    setRequired(required.filter((r) => champions.some((c) => c.apiName === r && v.includes(c.cost))))
  }
  const pickLevel = (lv: number) => {
    const p = LEVEL_PRESETS[lv]
    setSize(lv)
    pickCosts(p.costs)
    setLimits(p.maxPerCost)
  }
  const setLimit = (cost: number, value: string) => {
    const others = Object.fromEntries(Object.entries(limits).filter(([c]) => +c !== cost))
    setLimits(value ? { ...others, [cost]: +value } : others)
  }
  const click = (c: Champion) => {
    if (mode === 'require') {
      setRequired(toggle(required, c.apiName))
      setOwned(owned.filter((o) => o !== c.apiName))
    } else {
      setOwned(toggle(owned, c.apiName))
      setRequired(required.filter((r) => r !== c.apiName))
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-400">
        Best groups of champions by trait points: each trait is worth its highest active breakpoint (Pentakill 5 = 5 points,
        Pentakill 4 = 3, one unit wasted). Ties go to the deepest trait.
      </p>
      <Row label="Level">
        {Object.keys(LEVEL_PRESETS).map((lv) => (
          <Chip key={lv} active={level === lv} onClick={() => pickLevel(+lv)} title="Typical board for this level (rough shop odds)">
            {lv}
          </Chip>
        ))}
      </Row>
      <CostChips value={costs} onChange={pickCosts} />
      <Row label="Size">
        {SIZES.map((n) => (
          <Chip key={n} active={size === n} onClick={() => setSize(n)}>
            {n}
          </Chip>
        ))}
      </Row>
      <Row label="Max">
        {ascending(costs).map((c) => (
          <label key={c} className="flex items-center gap-1 text-sm text-slate-400">
            {c}-cost
            <select
              value={limits[c] ?? ''}
              onChange={(e) => setLimit(c, e.target.value)}
              className="rounded-lg bg-slate-800 px-2 py-1 text-sm text-slate-200"
            >
              <option value="">any</option>
              {Array.from({ length: size }, (_, n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        ))}
      </Row>
      <Row label="Click">
        <Chip active={mode === 'require'} onClick={() => setMode('require')} title="Every group must contain these champions">
          Require
        </Chip>
        <Chip active={mode === 'own'} onClick={() => setMode('own')} title="Champions you already have: groups using them get bonus points">
          I have it
        </Chip>
        {(mode === 'own' || owned.length > 0) && (
          <span className="flex items-center gap-1 text-sm text-slate-400">
            bonus per owned:
            {BONUSES.map((b) => (
              <Chip key={b} active={bonus === b} onClick={() => setBonus(b)}>
                +{b}
              </Chip>
            ))}
          </span>
        )}
        {(required.length > 0 || owned.length > 0) && (
          <button onClick={() => (setRequired([]), setOwned([]))} className="text-sm text-slate-400 hover:text-slate-200">
            Clear picks
          </button>
        )}
      </Row>
      <div className="flex flex-wrap gap-1">
        {candidates.map((c) => (
          <Unit
            key={c.apiName}
            c={c}
            active={required.includes(c.apiName)}
            owned={owned.includes(c.apiName)}
            onClick={() => click(c)}
          />
        ))}
      </div>
      <p className="text-xs text-slate-500">
        <span className="mr-1 inline-block size-2.5 rounded-sm bg-sky-700" /> required
        <span className="ml-3 mr-1 inline-block size-2.5 rounded-sm bg-amber-700" /> owned (+{bonus} points each)
      </p>
      {k < 0 && <p className="text-amber-300">More required champions than the team size.</p>}
      {!complete && (
        <p className="text-amber-300">
          {choose(rest.length, k).toLocaleString()} possible groups: the search stopped after {TIME_LIMIT_MS / 1000} s, so these are the
          best found so far. Pick fewer costs, add limits, or require some champions for exact results.
        </p>
      )}
      {loading && <p className="text-sm text-slate-400">Loading…</p>}
      {results.length > 0 && <p className="text-xs text-slate-500">{fromFile ? 'Precomputed results' : 'Searched live'}</p>}
      <ol className="space-y-2">
        {results.map((r, i) => (
          <li key={r.team.map((c) => c.apiName).join()} className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-900/80 p-2">
            <span className="w-6 text-right text-sm text-slate-500">{i + 1}</span>
            <span title="Trait points (+ owned bonus)" className="w-14 text-sm font-semibold text-emerald-300">
              {r.points} pt
              {r.extra > 0 && <span className="block text-xs font-normal text-amber-300">+{r.extra} owned</span>}
            </span>
            <div className="flex gap-1">
              {r.team.map((c) => (
                <Unit key={c.apiName} c={c} active={required.includes(c.apiName)} owned={ownedHere.includes(c)} />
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
