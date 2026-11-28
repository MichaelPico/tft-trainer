/**
 * Precomputes the best champion groups (Combos page, nothing required or owned) for every cost
 * filter and the given sizes, plus the level preset of each size (LEVEL_PRESETS), in parallel on
 * all cores. Each size goes to its own file, data/app/combos/size-<n>.json, which the page only
 * downloads when that size is picked. Sizes can be (re)computed step by step:
 *
 *   npm run combos -- 2-6      (sizes 2 to 6)
 *   npm run combos -- 7        (size 7)
 *   npm run combos -- 8 9 10
 *
 * Re-run all sizes after changing champion or trait data (the page ignores out-of-date files).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { LEVEL_PRESETS, bestCombos, choose, comboDataHash, comboKey, effectiveLimits } from '../src/combos.ts'

const ROOT = new URL('../data/app/', import.meta.url)
const OUT_DIR = new URL('combos/', ROOT)
const KEEP = 50
const COSTS = [1, 2, 3, 4, 5]

// Same data the app uses: champions with traits, and the traits they use.
type Champ = { apiName: string; cost: number; traits: string[] }
type Trait = { id: string; breakpoints: number[] }
const champions: Champ[] = JSON.parse(readFileSync(new URL('champions.json', ROOT), 'utf8')).champions.filter(
  (c: Champ) => c.traits.length,
)
const used = new Set(champions.flatMap((c) => c.traits))
const traits: Trait[] = JSON.parse(readFileSync(new URL('traits.json', ROOT), 'utf8')).traits.filter((t: Trait) => used.has(t.id))
const traitIndex = new Map(traits.map((t, i) => [t.id, i]))
const units = champions.map((c) => c.traits.map((id) => traitIndex.get(id)!))
const breakpoints = traits.map((t) => t.breakpoints)
const unitCost = champions.map((c) => c.cost)

type Task = { costs: number[]; size: number; maxPerCost: Record<number, number> }
type Done = Task & { teams: string[][]; ms: number }

const run = ({ costs, size, maxPerCost }: Task): Done => {
  const rest = champions.flatMap((c, i) => (costs.includes(c.cost) ? [i] : []))
  const t0 = performance.now()
  const { teams } = bestCombos({ units, breakpoints, must: [], rest, k: size, keep: KEEP, unitCost, maxPerCost })
  return { costs, size, maxPerCost, teams: teams.map((t) => t.map((i) => champions[i].apiName)), ms: performance.now() - t0 }
}

if (!isMainThread) {
  parentPort!.on('message', (task: Task) => parentPort!.postMessage(run(task)))
} else {
  const sizes = [
    ...new Set(
      process.argv.slice(2).flatMap((a) => {
        const [lo, hi = lo] = a.split('-').map(Number)
        return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)
      }),
    ),
  ]
  if (!sizes.length || sizes.some((s) => !(s >= 1 && s <= 10))) {
    console.error('Usage: npm run combos -- <sizes>   e.g. 2-6, or 7, or 8 9 10 (sizes 1 to 10)')
    process.exit(1)
  }

  // Every non-empty set of costs for each size, plus that size's level preset;
  // biggest searches first so cores stay busy.
  const subsets = Array.from({ length: 2 ** COSTS.length - 1 }, (_, m) => COSTS.filter((_, i) => (m + 1) & (1 << i)))
  const pool = (costs: number[]) => champions.filter((c) => costs.includes(c.cost)).length
  const byKey = new Map<string, Task>()
  for (const size of sizes) {
    const preset = LEVEL_PRESETS[size]
    const all: Task[] = subsets.map((costs) => ({ costs, size, maxPerCost: {} }))
    if (preset) all.push({ costs: preset.costs, size, maxPerCost: effectiveLimits(preset.costs, size, preset.maxPerCost) })
    for (const t of all) if (pool(t.costs) >= size) byKey.set(comboKey(t.costs, t.size, t.maxPerCost), t)
  }
  const tasks = [...byKey.values()].sort((a, b) => choose(pool(b.costs), b.size) - choose(pool(a.costs), a.size))

  const workers = Math.min(availableParallelism(), tasks.length)
  console.log(`${tasks.length} searches (sizes ${sizes.join(', ')}) on ${workers} cores…`)
  const start = performance.now()
  const results = new Map<number, Record<string, string[][]>>(sizes.map((s) => [s, {}]))
  let next = 0
  let done = 0
  await Promise.all(
    Array.from({ length: workers }, () => {
      const w = new Worker(new URL(import.meta.url))
      return new Promise<void>((resolve, reject) => {
        const feed = () => (next < tasks.length ? w.postMessage(tasks[next++]) : (w.terminate(), resolve()))
        w.on('message', (r: Done) => {
          results.get(r.size)![comboKey(r.costs, r.size, r.maxPerCost)] = r.teams
          done++
          if (r.ms > 1000) console.log(`  [${done}/${tasks.length}] ${comboKey(r.costs, r.size, r.maxPerCost)}: ${(r.ms / 1000).toFixed(1)} s`)
          feed()
        })
        w.on('error', reject)
        feed()
      })
    }),
  )

  // One file per size, stored compactly: champion apiNames once, teams as indices into that list.
  mkdirSync(OUT_DIR, { recursive: true })
  const hash = comboDataHash(champions, traits)
  const names = champions.map((c) => c.apiName).sort()
  const nameIndex = new Map(names.map((n, i) => [n, i]))
  console.log(`Done in ${((performance.now() - start) / 1000).toFixed(1)} s.`)
  for (const [size, res] of [...results].sort(([a], [b]) => a - b)) {
    const sorted = Object.fromEntries(
      Object.entries(res)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, teams]) => [k, teams.map((t) => t.map((n) => nameIndex.get(n)!))]),
    )
    const file = new URL(`size-${size}.json`, OUT_DIR)
    writeFileSync(file, JSON.stringify({ hash, keep: KEEP, champions: names, results: sorted }))
    console.log(`  data/app/combos/size-${size}.json: ${Object.keys(sorted).length} entries, ${(readFileSync(file).length / 1024).toFixed(0)} KB`)
  }
}
