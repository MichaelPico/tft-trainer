/**
 * Finds the best groups of `k` units (plus the required `must` units) by trait synergies.
 * Pure and dependency-free so it can be benchmarked/tested outside the app.
 *
 * - `units[u]`: trait indices of unit u
 * - `breakpoints[t]`: breakpoints of trait t (values <= 0 are placeholders and ignored)
 *
 * Score: each trait is worth its highest reached breakpoint (Pentakill 5 = 5, Pentakill 4 = 3,
 * one unit doing nothing), summed over traits. Ties go to the group with the deepest trait.
 *
 * 1. Seeding: a quick beam search fills the top list with strong groups.
 * 2. Branch and bound: before going down a branch, an optimistic estimate of the best score
 *    it could still reach is computed. If that can't beat the current worst kept group, the
 *    branch (and every later one at that level, since they have fewer units to choose from)
 *    is skipped. The scores are exactly those of checking every group (ties may differ).
 *
 * `timeLimit`: milliseconds; when hit, the search stops and `complete` is false (results are the best found so far).
 */

/** Points of a trait with `n` units: its highest reached breakpoint. */
export const traitPoints = (bp: number[], n: number) => Math.max(0, ...bp.filter((b) => b > 0 && n >= b))

export function bestCombos(
  units: number[][],
  breakpoints: number[][],
  must: number[],
  rest: number[],
  k: number,
  keep = 50,
  timeLimit = Infinity,
): { teams: number[][]; complete: boolean } {
  const MAX_N = 16
  const T = breakpoints.length
  const pts = breakpoints.map((bp) => Int8Array.from({ length: MAX_N }, (_, n) => traitPoints(bp, n)))
  const steps = breakpoints.map((bp) => [...new Set(bp.filter((b) => b > 0))].sort((a, b) => a - b))

  const counts = new Int8Array(T)
  const hist = new Int16Array(MAX_N) // how many traits are worth each number of points
  let points = 0
  const add = (u: number, d: number) => {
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

  // Suffix tables over `rest`: how many units from position i on have trait t,
  // and the most traits any of them has.
  const R = rest.length
  const avail = new Int16Array((R + 1) * T)
  const maxTraits = new Int8Array(R + 1)
  for (let i = R - 1; i >= 0; i--) {
    avail.copyWithin(i * T, (i + 1) * T, (i + 2) * T)
    for (const t of units[rest[i]]) avail[i * T + t]++
    maxTraits[i] = Math.max(maxTraits[i + 1], units[rest[i]].length)
  }

  // Optimistic points gain from adding r units chosen from rest[i..]. A trait reaches its next
  // breakpoints only if enough remaining units have it. Two bounds, the lower one is used:
  // 1. each unit adds at most the best points-per-unit rate of each of its traits; take the r best units;
  // 2. fractional knapsack over breakpoint steps, with r * maxTraits trait counts to spend.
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
      let v = 0
      for (const t of units[rest[j]]) v += rate[t]
      if (v <= best[r - 1]) continue
      let p = r - 1
      while (p > 0 && best[p - 1] < v) (best[p] = best[p - 1]), p--
      best[p] = v
    }
    let byUnit = 0
    for (let p = 0; p < r; p++) byUnit += best[p]

    order.sort((a, b) => value[b] / cost[b] - value[a] / cost[a])
    let room = r * maxTraits[i]
    let gain = 0
    for (const j of order) {
      if (room <= 0 || gain >= byUnit) break
      const take = Math.min(cost[j], room)
      gain += (value[j] * take) / cost[j]
      room -= take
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
    for (let d = 1; d <= k; d++) {
      const seen = new Set<string>()
      const next: { score: number; pos: number[] }[] = []
      for (const g of beam) {
        g.forEach((p) => add(rest[p], 1))
        for (let p = 0; p < R; p++) {
          if (g.includes(p)) continue
          const pos = [...g, p].sort((a, b) => a - b)
          const key = pos.join()
          if (seen.has(key)) continue
          seen.add(key)
          add(rest[p], 1)
          next.push({ score: current(), pos })
          add(rest[p], -1)
        }
        g.forEach((p) => add(rest[p], -1))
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
      add(rest[i], 1)
      pick.push(i)
      walk(i + 1)
      pick.pop()
      add(rest[i], -1)
    }
  }
  walk(0)
  return { teams: top.map((t) => [...must, ...t.pos.map((p) => rest[p])]), complete: !stopped }
}

export const choose = (n: number, k: number) => {
  let r = 1
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1)
  return Math.round(r)
}
