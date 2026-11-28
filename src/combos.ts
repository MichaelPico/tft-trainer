/**
 * Finds the best groups of `k` units (plus the required `must` units) by trait synergies.
 * Pure and dependency-free so it can be benchmarked/tested outside the app.
 *
 * - `units[u]`: trait indices of unit u (shared traits only)
 * - `breakpoints[t]`: breakpoints of trait t
 *
 * Ranking: most synergies needing 2+ units, then the sum of their tiers, then fewest
 * "loose" (inactive) traits. Trait counts are updated incrementally while walking the
 * combinations, and only the top `keep` groups are kept, so millions of groups are fine.
 */
export function bestCombos(
  units: number[][],
  breakpoints: number[][],
  must: number[],
  rest: number[],
  k: number,
  keep = 50,
): number[][] {
  const MAX_N = 16
  const table = (f: (bp: number[], n: number) => number) =>
    breakpoints.map((bp) => Int8Array.from({ length: MAX_N }, (_, n) => f(bp, n)))
  const syn = table((bp, n) => bp.filter((b) => b >= 2 && n >= b).length) // synergy tier at n units
  const isLoose = table((bp, n) => +(n > 0 && !bp.some((b) => b > 0 && n >= b))) // present but inactive

  const counts = new Int8Array(breakpoints.length)
  let active = 0
  let tiers = 0
  let loose = 0
  const add = (u: number, d: number) => {
    for (const t of units[u]) {
      const n = counts[t]
      const m = n + d
      active += +(syn[t][m] > 0) - +(syn[t][n] > 0)
      tiers += syn[t][m] - syn[t][n]
      loose += isLoose[t][m] - isLoose[t][n]
      counts[t] = m
    }
  }
  must.forEach((u) => add(u, 1))

  const top: { score: number; team: number[] }[] = []
  let worst = -Infinity
  const pick: number[] = []

  const walk = (start: number) => {
    if (pick.length === k) {
      const score = active * 10_000 + tiers * 100 - loose
      if (top.length < keep || score > worst) {
        top.push({ score, team: [...must, ...pick] })
        top.sort((a, b) => b.score - a.score)
        if (top.length > keep) top.pop()
        worst = top.length === keep ? top[keep - 1].score : -Infinity
      }
      return
    }
    for (let i = start; i <= rest.length - (k - pick.length); i++) {
      add(rest[i], 1)
      pick.push(rest[i])
      walk(i + 1)
      pick.pop()
      add(rest[i], -1)
    }
  }
  walk(0)
  return top.map((t) => t.team)
}

export const choose = (n: number, k: number) => {
  let r = 1
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1)
  return Math.round(r)
}
