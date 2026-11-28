/**
 * Finds the best groups of `k` units (plus the required `must` units) by trait synergies.
 * Pure and dependency-free so it can be benchmarked/tested outside the app.
 *
 * Score: each trait is worth its highest reached breakpoint (Pentakill 5 = 5, Pentakill 4 = 3,
 * one unit doing nothing), summed over traits, plus each unit's `bonus` (e.g. champions the
 * player already has). Ties go to the group with the deepest trait.
 *
 * 1. Seeding: a quick beam search fills the top list with strong groups.
 * 2. Branch and bound: before going down a branch, an optimistic estimate of the best score
 *    it could still reach is computed. If that can't beat the current worst kept group, the
 *    branch (and every later one at that level, since they have fewer units to choose from)
 *    is skipped. The scores are exactly those of checking every group (ties may differ).
 */

export type ComboQuery = {
  /** `units[u]`: trait indices of unit u. */
  units: number[][]
  /** `breakpoints[t]`: breakpoints of trait t (values <= 0 are placeholders and ignored). */
  breakpoints: number[][]
  /** Units every group must contain. */
  must: number[]
  /** Units to choose the other `k` from. */
  rest: number[]
  k: number
  keep?: number
  /** Milliseconds; when hit, the search stops and `complete` is false (best found so far). */
  timeLimit?: number
  /** Cost of each unit; needed for `maxPerCost`. */
  unitCost?: number[]
  /** Max units of a cost in the whole group (required units count; extras beyond the limit stay). */
  maxPerCost?: Record<number, number>
  /** Extra points per unit (integer). */
  bonus?: number[]
}

/** Points of a trait with `n` units: its highest reached breakpoint. */
export const traitPoints = (bp: number[], n: number) => Math.max(0, ...bp.filter((b) => b > 0 && n >= b))

export function bestCombos({
  units, breakpoints, must, rest, k, keep = 50, timeLimit = Infinity, unitCost = [], maxPerCost = {}, bonus = [],
}: ComboQuery): { teams: number[][]; complete: boolean } {
  const MAX_N = 16
  const T = breakpoints.length
  const pts = breakpoints.map((bp) => Int8Array.from({ length: MAX_N }, (_, n) => traitPoints(bp, n)))
  const steps = breakpoints.map((bp) => [...new Set(bp.filter((b) => b > 0))].sort((a, b) => a - b))
  const bonusOf = (u: number) => bonus[u] ?? 0

  const counts = new Int8Array(T)
  const hist = new Int16Array(MAX_N) // how many traits are worth each number of points
  let points = 0 // trait points + bonuses
  const add = (u: number, d: number) => {
    points += d * bonusOf(u)
    for (const t of units[u]) {
      const n = counts[t]
      const m = n + d
      const a = pts[t][n]
      const b = pts[t][m]
      points += b - a
      hist[a]--
      hist[b]++
      counts[t] = m
    }
  }
  const deepest = () => {
    let v = MAX_N - 1
    while (v > 0 && !hist[v]) v--
    return v
  }
  const current = () => points * 100 + deepest() // deepest <= 15, so it only breaks ties
  must.forEach((u) => add(u, 1))

  // Per-cost limits: how many more units of each cost may be added.
  const room = new Map<number, number>()
  for (const [c, max] of Object.entries(maxPerCost)) {
    room.set(+c, Math.max(0, max - must.filter((u) => unitCost[u] === +c).length))
  }
  const R = rest.length
  const costSlot = rest.map((u) => (room.has(unitCost[u]) ? unitCost[u] : -1)) // -1 = no limit
  const fits = (p: number) => costSlot[p] < 0 || room.get(costSlot[p])! > 0
  const take = (p: number, d: number) => costSlot[p] >= 0 && room.set(costSlot[p], room.get(costSlot[p])! - d)

  // Suffix tables over `rest`: how many units from position i on have trait t,
  // the most traits any of them has, and the biggest bonus.
  const avail = new Int16Array((R + 1) * T)
  const maxTraits = new Int8Array(R + 1)
  const maxBonus = new Float64Array(R + 1)
  for (let i = R - 1; i >= 0; i--) {
    avail.copyWithin(i * T, (i + 1) * T, (i + 2) * T)
    for (const t of units[rest[i]]) avail[i * T + t]++
    maxTraits[i] = Math.max(maxTraits[i + 1], units[rest[i]].length)
    maxBonus[i] = Math.max(maxBonus[i + 1], bonusOf(rest[i]))
  }

  // Optimistic points gain from adding r units chosen from rest[i..] (limits ignored, so it can
  // only overestimate). A trait reaches its next breakpoints only if enough remaining units have
  // it. Two bounds, the lower one is used:
  // 1. each unit adds at most its bonus plus the best points-per-unit rate of each of its traits;
  //    take the r best units;
  // 2. fractional knapsack over breakpoint steps with r * maxTraits trait counts to spend,
  //    plus r * the biggest bonus.
  const value: number[] = []
  const cost: number[] = []
  const order: number[] = []
  const rate = new Float64Array(T)
  const best = new Float64Array(16)
  const gainBound = (i: number, r: number) => {
    value.length = cost.length = order.length = 0
    for (let t = 0; t < T; t++) {
      const n = counts[t]
      const reach = n + Math.min(avail[i * T + t], r)
      let prevCount = n
      let prevPoints = pts[t][n]
      rate[t] = 0
      for (const b of steps[t]) {
        if (b <= n) continue
        if (b > reach) break
        rate[t] = Math.max(rate[t], (b - pts[t][n]) / (b - n))
        order.push(value.length)
        value.push(b - prevPoints)
        cost.push(b - prevCount)
        prevCount = prevPoints = b
      }
    }
    best.fill(0, 0, r)
    for (let j = i; j < R; j++) {
      let v = bonusOf(rest[j])
      for (const t of units[rest[j]]) v += rate[t]
      if (v <= best[r - 1]) continue
      let p = r - 1
      while (p > 0 && best[p - 1] < v) (best[p] = best[p - 1]), p--
      best[p] = v
    }
    let byUnit = 0
    for (let p = 0; p < r; p++) byUnit += best[p]

    order.sort((a, b) => value[b] / cost[b] - value[a] / cost[a])
    let left = r * maxTraits[i]
    let gain = r * maxBonus[i]
    for (const j of order) {
      if (left <= 0 || gain >= byUnit) break
      const n = Math.min(cost[j], left)
      gain += (value[j] * n) / cost[j]
      left -= n
    }
    return Math.min(gain, byUnit)
  }

  // Groups are stored as ascending positions in `rest` (the order the exact search visits them).
  const top: { score: number; pos: number[]; key: string }[] = []
  let worst = -Infinity
  const offer = (score: number, pos: number[]) => {
    if (top.length === keep && score <= worst) return
    const key = pos.join()
    if (top.some((t) => t.key === key)) return // already found by the seeding step
    top.push({ score, pos: [...pos], key })
    top.sort((a, b) => b.score - a.score)
    if (top.length > keep) top.pop()
    worst = top.length === keep ? top[keep - 1].score : -Infinity
  }

  // Seeding: a quick beam search (keep only the best `BEAM` partial groups at each size)
  // finds strong groups early. They raise `worst`, so the exact search below skips far more.
  const BEAM = 300
  if (k > 0 && R >= k) {
    let beam: number[][] = [[]]
    for (let d = 1; d <= k && beam.length; d++) {
      const seen = new Set<string>()
      const next: { score: number; pos: number[] }[] = []
      for (const g of beam) {
        g.forEach((p) => (add(rest[p], 1), take(p, 1)))
        for (let p = 0; p < R; p++) {
          if (g.includes(p) || !fits(p)) continue
          const pos = [...g, p].sort((a, b) => a - b)
          const key = pos.join()
          if (seen.has(key)) continue
          seen.add(key)
          add(rest[p], 1)
          next.push({ score: current(), pos })
          add(rest[p], -1)
        }
        g.forEach((p) => (add(rest[p], -1), take(p, -1)))
      }
      next.sort((a, b) => b.score - a.score)
      if (d === k) next.slice(0, keep).forEach((g) => offer(g.score, g.pos))
      beam = next.slice(0, BEAM).map((g) => g.pos)
    }
  }

  const pick: number[] = []
  const deadline = performance.now() + timeLimit
  let visits = 0
  let stopped = false

  const walk = (start: number) => {
    if (pick.length === k) {
      // Cheap check first: even the best tie-break can't beat `worst`.
      if (top.length < keep || points * 100 + MAX_N > worst) offer(current(), pick)
      return
    }
    const r = k - pick.length
    for (let i = start; i <= R - r; i++) {
      if (stopped || ((++visits & 0xfff) === 0 && (stopped = performance.now() > deadline))) return
      // Later positions have fewer units to choose from, so their bound is no higher: stop here.
      if (r > 1 && top.length === keep && (points + gainBound(i, r)) * 100 + MAX_N <= worst) return
      if (!fits(i)) continue
      add(rest[i], 1)
      take(i, 1)
      pick.push(i)
      walk(i + 1)
      pick.pop()
      take(i, -1)
      add(rest[i], -1)
    }
  }
  walk(0)
  return { teams: top.map((t) => [...must, ...t.pos.map((p) => rest[p])]), complete: !stopped }
}

/**
 * Fingerprint of the data the combo results depend on (champion costs and traits, trait
 * breakpoints, score version). Used to tell whether precomputed results are out of date.
 */
export function comboDataHash(
  champions: { apiName: string; cost: number; traits: string[] }[],
  traits: { id: string; breakpoints: number[] }[],
) {
  const canon = JSON.stringify([
    'points-v1',
    champions.map((c) => [c.apiName, c.cost, [...c.traits].sort()]).sort(),
    traits.map((t) => [t.id, t.breakpoints]).sort(),
  ])
  let h = 0x811c9dc5 // FNV-1a
  for (let i = 0; i < canon.length; i++) h = Math.imul(h ^ canon.charCodeAt(i), 0x01000193)
  return (h >>> 0).toString(16)
}

/**
 * Typical board at each level: size = level, the costs you'll mostly see in shops, and how many
 * of the expensive ones are realistic. Rough values based on usual TFT shop odds.
 */
export const LEVEL_PRESETS: Record<number, { costs: number[]; maxPerCost: Record<number, number> }> = {
  3: { costs: [1, 2], maxPerCost: {} },
  4: { costs: [1, 2, 3], maxPerCost: { 3: 1 } },
  5: { costs: [1, 2, 3], maxPerCost: { 3: 2 } },
  6: { costs: [1, 2, 3, 4], maxPerCost: { 4: 1 } },
  7: { costs: [1, 2, 3, 4], maxPerCost: { 4: 2 } },
  8: { costs: [1, 2, 3, 4, 5], maxPerCost: { 4: 3, 5: 1 } },
  9: { costs: [1, 2, 3, 4, 5], maxPerCost: { 5: 2 } },
  10: { costs: [1, 2, 3, 4, 5], maxPerCost: {} },
}

/** Limits that actually restrict anything: for selected costs and below the group size. */
export const effectiveLimits = (costs: number[], size: number, maxPerCost: Record<number, number>) =>
  Object.fromEntries(Object.entries(maxPerCost).filter(([c, m]) => costs.includes(+c) && m < size)) as Record<number, number>

/** Key of a precomputed result: costs ascending, size, then cost limits if any (e.g. "1,2,3,4|6|4:1"). */
export const comboKey = (costs: number[], size: number, maxPerCost: Record<number, number> = {}) => {
  const limits = Object.entries(effectiveLimits(costs, size, maxPerCost))
    .sort(([a], [b]) => +a - +b)
    .map(([c, m]) => `${c}:${m}`)
    .join(',')
  return `${[...costs].sort((a, b) => a - b).join(',')}|${size}${limits ? `|${limits}` : ''}`
}

export const choose = (n: number, k: number) => {
  let r = 1
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1)
  return Math.round(r)
}
